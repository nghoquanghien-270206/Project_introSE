/**
 * X2 Comprehensive RLS & Access-Control Role-Matrix Audit Test Suite
 *
 * Replays migrations #1–29 on a real PostgreSQL engine (PGlite) and executes real
 * queries under `SET LOCAL ROLE anon`, `SET LOCAL ROLE authenticated` (with JWT sub),
 * and `SET LOCAL ROLE service_role` across all 33 public tables, security-barrier views,
 * 3 Supabase Storage buckets, and all SECURITY DEFINER RPCs.
 *
 * Run:
 *   NODE_PATH=<path-to-pglite-node_modules> node --test src/supabase/tests/rls_x2_audit.test.mjs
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
  "20261205180000_tutor_suspension_management.sql",
  "20261206120000_pa5_integration_stabilization.sql",
  "20261207120000_create_user_notifications.sql",
  "20261207180000_sync_exception_and_pause_states.sql",
  "20261208180000_sync_payment_ticket_and_intrial_close.sql",
  "20261210120000_add_preferred_tutor_nomination.sql",
  "20261211120000_add_tutor_card_avatar_and_code.sql",
  "20261212120000_add_direct_messaging_and_ratings.sql",
  "20261213120000_add_direct_tutor_registration_flow.sql",
  "20261213180000_allow_reapply_withdrawn_application.sql",
  "20261214120000_paginate_public_classes_rpc.sql",
  "20261215120000_chat_inbox_preferences.sql",
  "20261216120000_flexible_tutor_profile_and_multi_experience.sql",
  "20261217120000_preserve_reviewer_role_prefix_masking.sql",
];

const ACTORS = {
  admin: "00000000-0000-4000-8000-000000000001",
  learner: "00000000-0000-4000-8000-000000000002",
  otherLearner: "00000000-0000-4000-8000-000000000003",
  applicant: "00000000-0000-4000-8000-000000000004",
  tutor: "00000000-0000-4000-8000-000000000005",
  suspendedTutor: "00000000-0000-4000-8000-000000000006",
};

async function asRole(db, role, userId, fn) {
  await db.exec("begin");
  try {
    if (userId) {
      await db.query("select set_config('request.jwt.claim.sub', $1, true)", [userId]);
    } else {
      await db.query("select set_config('request.jwt.claim.sub', '', true)");
    }
    await db.exec(`set local role ${role}`);
    const result = await fn();
    await db.exec("commit");
    return result;
  } catch (err) {
    await db.exec("rollback");
    throw err;
  }
}

async function expectDenied(db, role, userId, sql, params = [], pattern = /permission denied|row-level security|required|not permitted|cannot|must|invalid/i) {
  await assert.rejects(
    asRole(db, role, userId, () => db.query(sql, params)),
    pattern,
    `Expected ${role}(${userId || "anon"}) to be DENIED for: ${sql}`,
  );
}

const PILOT_WINDOW_START_MS = Date.parse("2026-12-01T00:00:00+07:00");
const PILOT_WINDOW_END_MS = Date.parse("2027-02-01T00:00:00+07:00");

function computeExpectedPrepaidQuote(budgetVnd, sessionsPerWeek, instantIso) {
  const instantMs = Date.parse(instantIso);
  const inPilotWindow = instantMs >= PILOT_WINDOW_START_MS && instantMs < PILOT_WINDOW_END_MS;
  const rate = inPilotWindow ? 0.30 : 0.35;
  const monthlyVnd = Math.round(budgetVnd * sessionsPerWeek * 4);
  const feeDueVnd = Math.round((monthlyVnd * rate) / 1000) * 1000;
  return { inPilotWindow, rate, monthlyVnd, feeDueVnd };
}

async function withFixedNow(instantIso, fn) {
  const realDateNow = Date.now;
  const fixedMs = Date.parse(instantIso);
  Date.now = () => fixedMs;
  try {
    return await fn();
  } finally {
    Date.now = realDateNow;
  }
}

async function bootstrapDatabase(migrationFiles = MIGRATION_FILES) {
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
      name text not null,
      metadata jsonb
    );
    alter table storage.objects enable row level security;
    grant select, insert, update, delete on storage.objects to anon, authenticated, service_role;
    grant select on storage.buckets to anon, authenticated, service_role;
  `);

  for (const file of migrationFiles) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
    await db.exec(sql);
  }

  // Provision all 6 actors via auth.users trigger
  await db.query(
    `insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
      ($1, 'admin@tutorbridge.test', now(), '{"full_name":"System Admin"}'),
      ($2, 'learner@tutorbridge.test', now(), '{"full_name":"Primary Learner"}'),
      ($3, 'other@tutorbridge.test', now(), '{"full_name":"Unrelated User"}'),
      ($4, 'applicant@tutorbridge.test', now(), '{"full_name":"Tutor Applicant"}'),
      ($5, 'tutor@tutorbridge.test', now(), '{"full_name":"Verified Tutor"}'),
      ($6, 'suspended@tutorbridge.test', now(), '{"full_name":"Suspended Tutor"}')`,
    [
      ACTORS.admin,
      ACTORS.learner,
      ACTORS.otherLearner,
      ACTORS.applicant,
      ACTORS.tutor,
      ACTORS.suspendedTutor,
    ],
  );

  await db.query("update public.profiles set is_admin = true where id = $1", [ACTORS.admin]);
  await db.query("update public.profiles set contact_phone = '0901234567' where id = $1", [ACTORS.learner]);

  return db;
}

test("X2 Full 6-Role RLS & Access Control Audit across 33 tables, views, buckets and RPCs", async (t) => {
  const db = await bootstrapDatabase();
  t.after(() => db.close());

  const state = {};

  await t.test("1. Auth profiles & avatars bucket server-side limits + RLS", async () => {
    // Verify avatars bucket tightened to 10MB PNG/JPEG
    const bucket = await db.query(
      "select id, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'avatars'",
    );
    assert.equal(bucket.rows[0].public, true);
    assert.equal(Number(bucket.rows[0].file_size_limit), 10485760);
    assert.deepEqual(bucket.rows[0].allowed_mime_types, ["image/png", "image/jpeg"]);

    // Anon cannot read profiles
    await expectDenied(db, "anon", null, "select * from public.profiles");

    // Learner reads only self; cannot escalate is_admin/is_tutor or switch to tutor mode
    const selfRows = await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query("select id from public.profiles"),
    );
    assert.deepEqual(selfRows.rows.map((r) => r.id), [ACTORS.learner]);

    await expectDenied(
      db,
      "authenticated",
      ACTORS.learner,
      "update public.profiles set is_admin = true where id = $1",
      [ACTORS.learner],
    );
    await expectDenied(
      db,
      "authenticated",
      ACTORS.learner,
      "update public.profiles set is_tutor = true where id = $1",
      [ACTORS.learner],
    );
    await expectDenied(
      db,
      "authenticated",
      ACTORS.learner,
      "update public.profiles set active_role = 'tutor' where id = $1",
      [ACTORS.learner],
      /check constraint/i,
    );

    // Admin reads all 6 profiles via profiles_admin_read (no RLS recursion)
    const adminProfiles = await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query("select count(*)::int as c from public.profiles"),
    );
    assert.equal(adminProfiles.rows[0].c, 6);

    // Storage avatars: owner can insert/delete own prefix; other user denied
    await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query("insert into storage.objects (bucket_id, name) values ('avatars', $1)", [
        `${ACTORS.learner}/avatar_1.jpg`,
      ]),
    );
    await expectDenied(
      db,
      "authenticated",
      ACTORS.otherLearner,
      "insert into storage.objects (bucket_id, name) values ('avatars', $1)",
      [`${ACTORS.learner}/hack.jpg`],
    );
    const delOther = await asRole(db, "authenticated", ACTORS.otherLearner, () =>
      db.query("delete from storage.objects where bucket_id = 'avatars' and name = $1 returning id", [
        `${ACTORS.learner}/avatar_1.jpg`,
      ]),
    );
    assert.equal(delOther.rows.length, 0);
    const delOwn = await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query("delete from storage.objects where bucket_id = 'avatars' and name = $1 returning id", [
        `${ACTORS.learner}/avatar_1.jpg`,
      ]),
    );
    assert.equal(delOwn.rows.length, 1);
  });

  await t.test("2. Tutor onboarding, credentials pending lock, Storage DELETE & Admin approval", async () => {
    // Anon denied on all 6 tutor tables
    for (const tbl of [
      "tutor_applications",
      "tutor_profiles",
      "tutor_profile_revisions",
      "tutor_credentials",
      "tutor_ai_cv_generations",
      "tutor_payout_accounts",
    ]) {
      await expectDenied(db, "anon", null, `select * from public.${tbl}`);
    }

    // Tutor candidate submits application + credential while pending
    const appRes = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query(
        `insert into public.tutor_applications (
          application_code, account_id, declared_full_name, application_phone, application_email,
          applicant_group, institution, academic_details, proposed_subjects, proposed_grade_levels,
          proposed_hourly_rate_vnd, teaching_formats, teaching_areas, bio, teaching_methods, strengths
        ) values (
          'APP-X2-001', $1, 'Tutor Full CCCD Name', '0908887777', 'tutor@tutorbridge.test',
          'student', 'HCMUS', 'Year 3 CS', array['Toan'], array['grade_10','grade_12'],
          200000, array['online','in_person'], array['Quan 5'], 'Bio', 'Methods', ''
        ) returning id`,
        [ACTORS.tutor],
      ),
    );
    state.tutorAppId = appRes.rows[0].id;

    // Upload 2 objects to private bucket tutor-credentials
    const finalizedPath = `${ACTORS.tutor}/cccd_front.png`;
    const draftPath = `${ACTORS.tutor}/draft_unused.png`;
    await asRole(db, "authenticated", ACTORS.tutor, async () => {
      await db.query("insert into storage.objects (bucket_id, name) values ('tutor-credentials', $1)", [
        finalizedPath,
      ]);
      await db.query("insert into storage.objects (bucket_id, name) values ('tutor-credentials', $1)", [
        draftPath,
      ]);
      const cred = await db.query(
        `insert into public.tutor_credentials (
          account_id, application_id, category, file_name, mime_type, file_size_bytes, storage_path
        ) values ($1, $2, 'cccd_front', 'cccd.png', 'image/png', 1024, $3) returning id`,
        [ACTORS.tutor, state.tutorAppId, finalizedPath],
      );
      state.appCredId = cred.rows[0].id;

      // Prove parent application row was locked & version-bumped in the SAME uncommitted transaction
      const txLock = await db.query(
        "select (pg_current_xact_id()::text) as xid, xmax::text as row_xmax, review_version from public.tutor_applications where id = $1",
        [state.tutorAppId],
      );
      assert.equal(txLock.rows[0].row_xmax, txLock.rows[0].xid);
      assert.equal(txLock.rows[0].review_version, 2);
    });

    // While pending: owner can toggle is_active (bumping review_version 2 -> 3 -> 4),
    // CAN delete unreferenced orphan draft, and is DENIED deleting referenced storage object directly!
    await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("update public.tutor_credentials set is_active = false where id = $1", [state.appCredId]),
    );
    await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("update public.tutor_credentials set is_active = true where id = $1", [state.appCredId]),
    );
    const appVerAfterToggle = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("select review_version from public.tutor_applications where id = $1", [state.tutorAppId]),
    );
    assert.equal(appVerAfterToggle.rows[0].review_version, 4);

    const delDraft = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("delete from storage.objects where bucket_id = 'tutor-credentials' and name = $1 returning id", [
        draftPath,
      ]),
    );
    assert.equal(delDraft.rows.length, 1);

    // Even while application is STILL pending, directly deleting a referenced credential file is DENIED
    const delPendingReferenced = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("delete from storage.objects where bucket_id = 'tutor-credentials' and name = $1 returning id", [
        finalizedPath,
      ]),
    );
    assert.equal(delPendingReferenced.rows.length, 0);

    // Other user cannot see tutor application or credentials or storage object
    const otherApps = await asRole(db, "authenticated", ACTORS.otherLearner, () =>
      db.query("select id from public.tutor_applications"),
    );
    assert.equal(otherApps.rows.length, 0);
    const otherObjs = await asRole(db, "authenticated", ACTORS.otherLearner, () =>
      db.query("select id from storage.objects where bucket_id = 'tutor-credentials'"),
    );
    assert.equal(otherObjs.rows.length, 0);

    // Non-admin cannot approve tutor application
    await expectDenied(
      db,
      "authenticated",
      ACTORS.tutor,
      "select public.approve_tutor_application($1, 4, gen_random_uuid())",
      [state.tutorAppId],
      /Admin privileges required/i,
    );

    // Admin (User JWT) views credentials; stale review_version=1 MUST fail with conflict!
    const adminObjs = await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query("select id from storage.objects where bucket_id = 'tutor-credentials'"),
    );
    assert.equal(adminObjs.rows.length, 1);

    await expectDenied(
      db,
      "authenticated",
      ACTORS.admin,
      "select public.approve_tutor_application($1, 1, gen_random_uuid())",
      [state.tutorAppId],
      /Application review_version conflict/i,
    );

    const profRes = await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query("select public.approve_tutor_application($1, 4, gen_random_uuid()) as id", [state.tutorAppId]),
    );
    state.tutorProfileId = profRes.rows[0].id;

    // Anon can now read public_tutors (verified + public, no PII)
    const pubTutors = await asRole(db, "anon", null, () =>
      db.query("select account_id, display_name from public.public_tutors"),
    );
    assert.equal(pubTutors.rows.length, 1);
    assert.equal(pubTutors.rows[0].account_id, ACTORS.tutor);

    // AFTER approval: owner DENIED inserting new credentials into approved application
    await expectDenied(
      db,
      "authenticated",
      ACTORS.tutor,
      `insert into public.tutor_credentials (
        account_id, application_id, category, file_name, mime_type, file_size_bytes, storage_path
      ) values ($1, $2, 'transcript', 'late.pdf', 'application/pdf', 2048, $3)`,
      [ACTORS.tutor, state.tutorAppId, `${ACTORS.tutor}/late.pdf`],
    );

    // Simulate post-RLS race arrival (service_role bypasses RLS): BEFORE trigger MUST reject & roll back
    // both INSERT and UPDATE(is_active) against an already-approved application!
    await expectDenied(
      db,
      "service_role",
      null,
      `insert into public.tutor_credentials (
        account_id, application_id, category, file_name, mime_type, file_size_bytes, storage_path
      ) values ($1, $2, 'transcript', 'race_after_approve.pdf', 'application/pdf', 2048, $3)`,
      [ACTORS.tutor, state.tutorAppId, `${ACTORS.tutor}/race_after_approve.pdf`],
      /Cannot modify credentials for a finalized/i,
    );
    await expectDenied(
      db,
      "service_role",
      null,
      "update public.tutor_credentials set is_active = false where id = $1",
      [state.appCredId],
      /Cannot modify credentials for a finalized/i,
    );
    const approvedCredCount = await db.query(
      "select count(*)::int as c, bool_and(is_active) as all_active from public.tutor_credentials where application_id = $1",
      [state.tutorAppId],
    );
    assert.equal(approvedCredCount.rows[0].c, 1);
    assert.equal(approvedCredCount.rows[0].all_active, true);

    // Rejected application race guard: applicant submits, credential bumps version, stale reject conflicts,
    // final reject succeeds, and post-RLS trigger rejects late INSERT / UPDATE(is_active)!
    const rejAppRes = await asRole(db, "authenticated", ACTORS.applicant, () =>
      db.query(
        `insert into public.tutor_applications (
          application_code, account_id, declared_full_name, application_phone, application_email,
          applicant_group, institution, academic_details, proposed_subjects, proposed_grade_levels,
          proposed_hourly_rate_vnd, teaching_formats, teaching_areas, bio, teaching_methods
        ) values (
          'APP-X2-REJ-001', $1, 'Applicant Reject Test', '0906665555', 'applicant@tutorbridge.test',
          'student', 'HCMUS', 'Year 1', array['Toan'], array['grade_10'],
          150000, array['online'], array[]::text[], 'Bio', 'Methods'
        ) returning id`,
        [ACTORS.applicant],
      ),
    );
    const rejAppCredPath = `${ACTORS.applicant}/app_cccd.png`;
    const rejAppCred = await asRole(db, "authenticated", ACTORS.applicant, async () => {
      await db.query(
        "insert into storage.objects (bucket_id, name, metadata) values ('tutor-credentials', $1, $2::jsonb)",
        [rejAppCredPath, JSON.stringify({ size: 1024, mimetype: "image/png" })],
      );
      return db.query(
        `insert into public.tutor_credentials (
          account_id, application_id, category, file_name, mime_type, file_size_bytes, storage_path
        ) values ($1, $2, 'cccd_front', 'app_cccd.png', 'image/png', 1024, $3) returning id`,
        [ACTORS.applicant, rejAppRes.rows[0].id, rejAppCredPath],
      );
    });
    await expectDenied(
      db,
      "authenticated",
      ACTORS.admin,
      "select public.reject_tutor_application($1, 1, 'Stale reject', gen_random_uuid())",
      [rejAppRes.rows[0].id],
      /Application review_version conflict/i,
    );
    await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query("select public.reject_tutor_application($1, 2, 'Unclear student ID', gen_random_uuid())", [
        rejAppRes.rows[0].id,
      ]),
    );
    await expectDenied(
      db,
      "service_role",
      null,
      `insert into public.tutor_credentials (
        account_id, application_id, category, file_name, mime_type, file_size_bytes, storage_path
      ) values ($1, $2, 'transcript', 'race_after_reject.pdf', 'application/pdf', 1024, $3)`,
      [ACTORS.applicant, rejAppRes.rows[0].id, `${ACTORS.applicant}/race_after_reject.pdf`],
      /Cannot modify credentials for a finalized/i,
    );
    await expectDenied(
      db,
      "service_role",
      null,
      "update public.tutor_credentials set is_active = false where id = $1",
      [rejAppCred.rows[0].id],
      /Cannot modify credentials for a finalized/i,
    );

    // AFTER approval: owner DENIED toggling is_active on finalized credential
    const updFinalCred = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("update public.tutor_credentials set is_active = false where id = $1 returning id", [
        state.appCredId,
      ]),
    );
    assert.equal(updFinalCred.rows.length, 0);

    // AFTER approval: owner DENIED deleting finalized storage file from tutor-credentials
    const delFinalObj = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("delete from storage.objects where bucket_id = 'tutor-credentials' and name = $1 returning id", [
        finalizedPath,
      ]),
    );
    assert.equal(delFinalObj.rows.length, 0);

    // Verified tutor DENIED submitting another tutor_applications row (UC-07 1b/1e)
    await expectDenied(
      db,
      "authenticated",
      ACTORS.tutor,
      `insert into public.tutor_applications (
        application_code, account_id, declared_full_name, application_phone, application_email,
        applicant_group, institution, academic_details, proposed_subjects, proposed_grade_levels,
        proposed_hourly_rate_vnd, teaching_formats, teaching_areas, bio, teaching_methods
      ) values (
        'APP-X2-DUP', $1, 'Dup', '0908887777', 'tutor@tutorbridge.test',
        'student', 'HCMUS', 'Year 4', array['Ly'], array['grade_11'],
        220000, array['online'], array[]::text[], 'Bio', 'Methods'
      )`,
      [ACTORS.tutor],
    );
  });

  await t.test("3. Tutor Dual-Role isolation, credential revision_version auto-bump & suspension sync", async () => {
    // Verified tutor starts in active_role = 'learner' -> DENIED mutating tutor_profiles or revisions
    const updInLearnerMode = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("update public.tutor_profiles set hourly_rate_vnd = 250000 where id = $1 returning id", [
        state.tutorProfileId,
      ]),
    );
    assert.equal(updInLearnerMode.rows.length, 0);

    await expectDenied(
      db,
      "authenticated",
      ACTORS.tutor,
      `insert into public.tutor_profile_revisions (
        tutor_profile_id, account_id, revision_kind, proposed_subjects, proposed_grade_levels,
        proposed_bio, proposed_teaching_methods
      ) values ($1, $2, 'profile_update', array['Toan'], array['grade_12'], 'New bio', 'New method')`,
      [state.tutorProfileId, ACTORS.tutor],
    );

    // Switch verified tutor to active_role = 'tutor'
    await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("update public.profiles set active_role = 'tutor' where id = $1", [ACTORS.tutor]),
    );

    // Now ALLOWED to update immediate fields & create pending revision
    const updInTutorMode = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("update public.tutor_profiles set hourly_rate_vnd = 250000 where id = $1 returning hourly_rate_vnd", [
        state.tutorProfileId,
      ]),
    );
    assert.equal(Number(updInTutorMode.rows[0].hourly_rate_vnd), 250000);

    const revRes = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query(
        `insert into public.tutor_profile_revisions (
          tutor_profile_id, account_id, revision_kind, proposed_subjects, proposed_grade_levels,
          proposed_bio, proposed_teaching_methods
        ) values ($1, $2, 'combined', array['Toan','Vat ly'], array['grade_12'], 'Bio v1', 'Method v1')
        returning id, review_version`,
        [state.tutorProfileId, ACTORS.tutor],
      ),
    );
    state.revisionId = revRes.rows[0].id;
    assert.equal(revRes.rows[0].review_version, 1);

    // Direct edit bumps review_version 1 -> 2
    const bump1 = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("update public.tutor_profile_revisions set proposed_bio = 'Bio v2' where id = $1 returning review_version", [
        state.revisionId,
      ]),
    );
    assert.equal(bump1.rows[0].review_version, 2);

    // Upload both an orphan draft and a referenced credential for the pending revision
    const revRefPath = `${ACTORS.tutor}/phys.pdf`;
    const revOrphanPath = `${ACTORS.tutor}/phys_orphan.pdf`;
    let revCredId;
    await asRole(db, "authenticated", ACTORS.tutor, async () => {
      await db.query("insert into storage.objects (bucket_id, name) values ('tutor-credentials', $1)", [revRefPath]);
      await db.query("insert into storage.objects (bucket_id, name) values ('tutor-credentials', $1)", [revOrphanPath]);

      // Attaching new_subject_proof credential locks parent revision FOR UPDATE & bumps review_version 2 -> 3
      const revCredRes = await db.query(
        `insert into public.tutor_credentials (
          account_id, revision_id, category, target_subjects, file_name, mime_type, file_size_bytes, storage_path
        ) values ($1, $2, 'new_subject_proof', array['Vat ly'], 'phys.pdf', 'application/pdf', 4096, $3)
        returning id`,
        [ACTORS.tutor, state.revisionId, revRefPath],
      );
      revCredId = revCredRes.rows[0].id;

      const revTxLock = await db.query(
        "select (pg_current_xact_id()::text) as xid, xmax::text as row_xmax, review_version from public.tutor_profile_revisions where id = $1",
        [state.revisionId],
      );
      assert.equal(revTxLock.rows[0].row_xmax, revTxLock.rows[0].xid);
      assert.equal(revTxLock.rows[0].review_version, 3);
    });

    // Storage DELETE while revision is PENDING: orphan upload ALLOWED, referenced credential DENIED!
    const delRevOrphan = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("delete from storage.objects where bucket_id = 'tutor-credentials' and name = $1 returning id", [
        revOrphanPath,
      ]),
    );
    assert.equal(delRevOrphan.rows.length, 1);

    const delPendingRevRef = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("delete from storage.objects where bucket_id = 'tutor-credentials' and name = $1 returning id", [
        revRefPath,
      ]),
    );
    assert.equal(delPendingRevRef.rows.length, 0);

    // Controlled deactivation (UPDATE is_active = false) locks parent revision & bumps review_version 3 -> 4
    await asRole(db, "authenticated", ACTORS.tutor, async () => {
      await db.query("update public.tutor_credentials set is_active = false where id = $1", [revCredId]);
      const toggleTxLock = await db.query(
        "select (pg_current_xact_id()::text) as xid, xmax::text as row_xmax, review_version from public.tutor_profile_revisions where id = $1",
        [state.revisionId],
      );
      assert.equal(toggleTxLock.rows[0].row_xmax, toggleTxLock.rows[0].xid);
      assert.equal(toggleTxLock.rows[0].review_version, 4);
    });

    // Even after is_active = false, referenced credential file remains protected in Storage for audit trail
    const delInactiveRevRef = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("delete from storage.objects where bucket_id = 'tutor-credentials' and name = $1 returning id", [
        revRefPath,
      ]),
    );
    assert.equal(delInactiveRevRef.rows.length, 0);

    // Admin approve/reject with stale review_version = 2 MUST conflict after credential insert/toggle!
    await expectDenied(
      db,
      "authenticated",
      ACTORS.admin,
      "select public.approve_tutor_profile_revision($1, 2, gen_random_uuid())",
      [state.revisionId],
      /Revision review_version conflict/i,
    );
    await expectDenied(
      db,
      "authenticated",
      ACTORS.admin,
      "select public.reject_tutor_profile_revision($1, 2, 'Stale version', gen_random_uuid())",
      [state.revisionId],
      /Revision review_version conflict/i,
    );

    // Admin rejects revision at version 4 -> post-RLS race arrival (service_role) MUST be rejected & rolled back!
    await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query("select public.reject_tutor_profile_revision($1, 4, 'Missing active subject proof', gen_random_uuid())", [
        state.revisionId,
      ]),
    );
    await expectDenied(
      db,
      "service_role",
      null,
      `insert into public.tutor_credentials (
        account_id, revision_id, category, target_subjects, file_name, mime_type, file_size_bytes, storage_path
      ) values ($1, $2, 'new_subject_proof', array['Vat ly'], 'race_rej.pdf', 'application/pdf', 2048, $3)`,
      [ACTORS.tutor, state.revisionId, `${ACTORS.tutor}/race_rej.pdf`],
      /Cannot modify credentials for a finalized/i,
    );
    await expectDenied(
      db,
      "service_role",
      null,
      "update public.tutor_credentials set is_active = true where id = $1",
      [revCredId],
      /Cannot modify credentials for a finalized/i,
    );

    // Create a second revision, attach credential, Admin approves at current version -> post-RLS race rejected!
    const rev2Res = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query(
        `insert into public.tutor_profile_revisions (
          tutor_profile_id, account_id, revision_kind, proposed_subjects, proposed_grade_levels,
          proposed_bio, proposed_teaching_methods
        ) values ($1, $2, 'combined', array['Toan','Vat ly'], array['grade_12'], 'Bio v3', 'Method v3')
        returning id`,
        [state.tutorProfileId, ACTORS.tutor],
      ),
    );
    const rev2CredPath = `${ACTORS.tutor}/phys_v2.pdf`;
    const rev2Cred = await asRole(db, "authenticated", ACTORS.tutor, async () => {
      await db.query(
        "insert into storage.objects (bucket_id, name, metadata) values ('tutor-credentials', $1, $2::jsonb)",
        [rev2CredPath, JSON.stringify({ size: 2048, mimetype: "application/pdf" })],
      );
      return db.query(
        `insert into public.tutor_credentials (
          account_id, revision_id, category, target_subjects, file_name, mime_type, file_size_bytes, storage_path
        ) values ($1, $2, 'new_subject_proof', array['Vat ly'], 'phys_v2.pdf', 'application/pdf', 2048, $3)
        returning id`,
        [ACTORS.tutor, rev2Res.rows[0].id, rev2CredPath],
      );
    });
    await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query("select public.approve_tutor_profile_revision($1, 2, gen_random_uuid())", [rev2Res.rows[0].id]),
    );
    await expectDenied(
      db,
      "service_role",
      null,
      `insert into public.tutor_credentials (
        account_id, revision_id, category, target_subjects, file_name, mime_type, file_size_bytes, storage_path
      ) values ($1, $2, 'new_subject_proof', array['Vat ly'], 'race_app.pdf', 'application/pdf', 2048, $3)`,
      [ACTORS.tutor, rev2Res.rows[0].id, `${ACTORS.tutor}/race_app.pdf`],
      /Cannot modify credentials for a finalized/i,
    );
    await expectDenied(
      db,
      "service_role",
      null,
      "update public.tutor_credentials set is_active = false where id = $1",
      [rev2Cred.rows[0].id],
      /Cannot modify credentials for a finalized/i,
    );

    // Payout account creation by tutor + Admin verification via review_tutor_payout_account RPC
    const paRes = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query(
        `insert into public.tutor_payout_accounts (
          account_id, bank_code, bank_name, account_number_last4, account_number_ref, account_holder_name, is_default
        ) values ($1, 'VCB', 'Vietcombank', '5678', 'vault:vcb_01', 'VERIFIED TUTOR', true) returning id`,
        [ACTORS.tutor],
      ),
    );
    state.tutorPayoutAccountId = paRes.rows[0].id;

    // Tutor cannot self-verify payout account (column privilege denied + RPC admin-only)
    await expectDenied(
      db,
      "authenticated",
      ACTORS.tutor,
      "update public.tutor_payout_accounts set verification_status = 'verified' where id = $1",
      [state.tutorPayoutAccountId],
    );
    await expectDenied(
      db,
      "authenticated",
      ACTORS.tutor,
      "select public.review_tutor_payout_account($1, 'verified')",
      [state.tutorPayoutAccountId],
      /Admin privileges required/i,
    );
    await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query("select public.review_tutor_payout_account($1, 'verified')", [state.tutorPayoutAccountId]),
    );

    // Setup suspendedTutor: create & approve, create pending revision, then suspend
    const suspApp = await asRole(db, "authenticated", ACTORS.suspendedTutor, () =>
      db.query(
        `insert into public.tutor_applications (
          application_code, account_id, declared_full_name, application_phone, application_email,
          applicant_group, institution, academic_details, proposed_subjects, proposed_grade_levels,
          proposed_hourly_rate_vnd, teaching_formats, teaching_areas, bio, teaching_methods
        ) values (
          'APP-X2-SUSP-1', $1, 'Susp Name', '0907776666', 'suspended@tutorbridge.test',
          'student', 'HCMUS', 'Year 2', array['Hoa'], array['grade_10'],
          150000, array['online'], array[]::text[], 'Bio', 'Methods'
        ) returning id`,
        [ACTORS.suspendedTutor],
      ),
    );
    const suspProf = await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query("select public.approve_tutor_application($1, 1, gen_random_uuid()) as id", [suspApp.rows[0].id]),
    );
    await asRole(db, "authenticated", ACTORS.suspendedTutor, () =>
      db.query("update public.profiles set active_role = 'tutor' where id = $1", [ACTORS.suspendedTutor]),
    );
    const suspRev = await asRole(db, "authenticated", ACTORS.suspendedTutor, () =>
      db.query(
        `insert into public.tutor_profile_revisions (
          tutor_profile_id, account_id, revision_kind, proposed_subjects, proposed_grade_levels,
          proposed_bio, proposed_teaching_methods
        ) values ($1, $2, 'profile_update', array['Hoa'], array['grade_10'], 'Susp rev', 'Susp method') returning id`,
        [suspProf.rows[0].id, ACTORS.suspendedTutor],
      ),
    );

    // Suspend tutor via service_role -> trigger atomically resets profiles.is_tutor=false & active_role='learner'
    await asRole(db, "service_role", null, () =>
      db.query(
        "update public.tutor_profiles set verification_status = 'suspended', suspended_reason = 'Tam ngung kiem tra he thong' where id = $1",
        [suspProf.rows[0].id],
      ),
    );
    const syncedProf = await db.query("select is_tutor, active_role from public.profiles where id = $1", [
      ACTORS.suspendedTutor,
    ]);
    assert.equal(syncedProf.rows[0].is_tutor, false);
    assert.equal(syncedProf.rows[0].active_role, "learner");

    // Admin CANNOT approve revision for suspended profile
    await expectDenied(
      db,
      "authenticated",
      ACTORS.admin,
      "select public.approve_tutor_profile_revision($1, 1, gen_random_uuid())",
      [suspRev.rows[0].id],
      /suspended/i,
    );

    // Suspended tutor IS ALLOWED to submit a fresh re-application (UC-07 reactivation exception)
    const reApp = await asRole(db, "authenticated", ACTORS.suspendedTutor, () =>
      db.query(
        `insert into public.tutor_applications (
          application_code, account_id, declared_full_name, application_phone, application_email,
          applicant_group, institution, academic_details, proposed_subjects, proposed_grade_levels,
          proposed_hourly_rate_vnd, teaching_formats, teaching_areas, bio, teaching_methods
        ) values (
          'APP-X2-SUSP-REAPPLY', $1, 'Susp Name', '0907776666', 'suspended@tutorbridge.test',
          'student', 'HCMUS', 'Year 3', array['Hoa'], array['grade_10'],
          160000, array['online'], array[]::text[], 'Reapply Bio', 'Methods'
        ) returning id`,
        [ACTORS.suspendedTutor],
      ),
    );
    assert.ok(reApp.rows[0].id);
  });

  await t.test("4. Tuition needs_spec_review lock, Dual-Role apply, Private Address & Admin read", async () => {
    // Learner publishes a normal in-person request + a hidden needs_spec_review request
    const reqRes = await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query(
        `select public.publish_tuition_request(
          gen_random_uuid(),
          '{"title":"Toan lop 12 on thi","subject":"Toan","grade":"grade_12","budget":200000,"price_unit":"hour","schedule_type":"flexible","sessions_per_week":2,"session_minutes":90,"learning_mode":"in_person","public_street":"Nguyen Van Cu","district":"Quan 5"}'::jsonb,
          '[{"day_of_week":"monday","start_time":"18:00","end_time":"21:00"},{"day_of_week":"wednesday","start_time":"18:00","end_time":"21:00"}]'::jsonb,
          '123/45 Secret Home Address, Quan 5'
        ) as id`,
      ),
    );
    state.requestId = reqRes.rows[0].id;

    // Create a hidden needs_spec_review=true request via service_role
    const hiddenRes = await asRole(db, "service_role", null, async () => {
      const r = await db.query(
        `insert into public.tuition_requests (
          user_id, title, subject, grade, budget, learning_mode, needs_spec_review, sessions_per_week
        ) values ($1, 'Legacy Hidden Class', 'Toan', 'grade_10', 150000, 'online', true, 1) returning id`,
        [ACTORS.learner],
      );
      await db.query(
        "insert into public.availability_slots (request_id, day_of_week, start_time, end_time) values ($1, 'friday', '18:00', '20:00')",
        [r.rows[0].id],
      );
      return r;
    });
    state.hiddenRequestId = hiddenRes.rows[0].id;

    // Anon sees public request/slots ONLY; DENIED seeing hidden needs_spec_review request OR its slots
    const anonReqs = await asRole(db, "anon", null, () => db.query("select id from public.tuition_requests"));
    assert.deepEqual(anonReqs.rows.map((r) => r.id), [state.requestId]);
    const anonSlots = await asRole(db, "anon", null, () =>
      db.query("select distinct request_id from public.availability_slots"),
    );
    assert.deepEqual(anonSlots.rows.map((r) => r.request_id), [state.requestId]);

    // Anon denied private details, class_applications, tuition_request_events
    await expectDenied(db, "anon", null, "select * from public.tuition_request_private_details");
    await expectDenied(db, "anon", null, "select * from public.class_applications");
    await expectDenied(db, "anon", null, "select * from public.tuition_request_events");

    // Tutor DENIED applying to hidden needs_spec_review=true request
    await expectDenied(
      db,
      "authenticated",
      ACTORS.tutor,
      "insert into public.class_applications (request_id, tutor_id, proposed_rate, note) values ($1, $2, 150000, 'hi')",
      [state.hiddenRequestId, ACTORS.tutor],
    );

    // Suspended tutor DENIED applying to normal request
    await expectDenied(
      db,
      "authenticated",
      ACTORS.suspendedTutor,
      "insert into public.class_applications (request_id, tutor_id, proposed_rate, note) values ($1, $2, 200000, 'hi')",
      [state.requestId, ACTORS.suspendedTutor],
    );

    // Verified tutor in tutor mode ALLOWED to apply to normal request
    const appRes = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query(
        "insert into public.class_applications (request_id, tutor_id, proposed_rate, proposed_rate_unit, note) values ($1, $2, 200000, 'hour', 'Ready') returning id",
        [state.requestId, ACTORS.tutor],
      ),
    );
    state.classAppId = appRes.rows[0].id;

    // Learner CANNOT select tutor candidate after Migration 15; Admin selects candidate
    await expectDenied(
      db,
      "authenticated",
      ACTORS.learner,
      "select public.select_tuition_candidate($1)",
      [state.classAppId],
      /Administrator privileges required/i,
    );
    await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query("select public.select_tuition_candidate($1)", [state.classAppId]),
    );

    // Tutor & otherLearner CANNOT directly read tuition_request_private_details
    const tutorPriv = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("select full_address from public.tuition_request_private_details where request_id = $1", [
        state.requestId,
      ]),
    );
    assert.equal(tutorPriv.rows.length, 0);

    // Admin (User JWT) CAN read hidden request, private details, applications, slots for UC-22 arbitration
    const adminReqs = await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query("select count(*)::int as c from public.tuition_requests"),
    );
    assert.equal(adminReqs.rows[0].c, 2);
    const adminPriv = await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query("select full_address from public.tuition_request_private_details where request_id = $1", [
        state.requestId,
      ]),
    );
    assert.equal(adminPriv.rows.length, 1);
  });

  await t.test("5. Insurance RLS: Tutor-only brokerage/refunds, Dual-Role reports, Active-ticket evidence, Cancelled PII cutoff & Admin JWT", async () => {
    // Seed engagement (atomically created by select_tuition_candidate in Test 4 under Migration #17),
    // obligations, session, matched deposit ledger, deposit_refund, and insurance claim via service_role
    await asRole(db, "service_role", null, async () => {
      const existingEng = await db.query(
        "select id, status from public.class_engagements where selected_application_id = $1",
        [state.classAppId],
      );
      assert.equal(existingEng.rows.length, 1);
      assert.equal(existingEng.rows[0].status, "selected");

      const eng = await db.query(
        `update public.class_engagements
         set
           payment_plan = 'postpaid',
           commission_rate = 0.3500,
           tuition_amount_vnd = 200000,
           tuition_unit = 'hour',
           sessions_per_week = 2,
           session_duration_minutes = 90,
           monthly_tuition_vnd = 2400000,
           fee_due_vnd = 840000,
           status = 'assigned',
           contact_released_at = now(),
           official_start_date = '2026-12-01'
         where selected_application_id = $1
         returning id`,
        [state.classAppId],
      );
      state.engagementId = eng.rows[0].id;

      const ob = await db.query(
        `insert into public.payment_obligations (engagement_id, kind, amount_due_vnd, open_due_at, status)
        values ($1, 'postpaid_deposit', 100000, now() + interval '24 hours', 'paid') returning id`,
        [state.engagementId],
      );
      state.obligationId = ob.rows[0].id;

      const sess = await db.query(
        `insert into public.payment_sessions (obligation_id, qr_created_at, payment_due_at, reference, amount_vnd, status)
        values ($1, now(), now() + interval '15 minutes', 'TB-DEP-X2-001', 100000, 'paid') returning id`,
        [state.obligationId],
      );
      state.sessionId = sess.rows[0].id;

      const led = await db.query(
        `insert into public.payment_ledger (obligation_id, session_id, provider_transaction_id, bank_completed_at, reconciled_at, amount_received_vnd, status)
        values ($1, $2, 'BANK-TX-X2-001', now(), now(), 100000, 'matched') returning id`,
        [state.obligationId, state.sessionId],
      );
      state.depositLedgerId = led.rows[0].id;

      const dr = await db.query(
        `insert into public.deposit_refunds (engagement_id, deposit_ledger_id, approved_amount_vnd, payout_account_id, payout_destination_ref, status)
        values ($1, $2, 100000, $3, 'VCB ****5678', 'pending_review') returning id`,
        [state.engagementId, state.depositLedgerId, state.tutorPayoutAccountId],
      );
      state.depositRefundId = dr.rows[0].id;
    });

    // Learner MUST NOT see Tutor's brokerage obligations, QR sessions, ledger, or deposit refunds!
    for (const tbl of ["payment_obligations", "payment_sessions", "payment_ledger", "deposit_refunds"]) {
      const learnerRows = await asRole(db, "authenticated", ACTORS.learner, () =>
        db.query(`select id from public.${tbl}`),
      );
      assert.equal(learnerRows.rows.length, 0, `Learner should see 0 rows in ${tbl}`);

      const tutorRows = await asRole(db, "authenticated", ACTORS.tutor, () =>
        db.query(`select id from public.${tbl}`),
      );
      assert.equal(tutorRows.rows.length, 1, `Tutor should see 1 row in ${tbl}`);

      const adminRows = await asRole(db, "authenticated", ACTORS.admin, () =>
        db.query(`select id from public.${tbl}`),
      );
      assert.equal(adminRows.rows.length, 1, `Admin should see 1 row in ${tbl}`);
    }

    // schedule_reports Dual-Role guard: tutor denied in learner mode, allowed in tutor mode
    await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("update public.profiles set active_role = 'learner' where id = $1", [ACTORS.tutor]),
    );
    await expectDenied(
      db,
      "authenticated",
      ACTORS.tutor,
      `insert into public.schedule_reports (engagement_id, reported_by, report_kind, weekly_weekdays, due_at)
      values ($1, $2, 'weekly_schedule', array['monday','wednesday'], now() + interval '1 day')`,
      [state.engagementId, ACTORS.tutor],
    );
    await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("update public.profiles set active_role = 'tutor' where id = $1", [ACTORS.tutor]),
    );
    await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query(
        `insert into public.schedule_reports (engagement_id, reported_by, report_kind, weekly_weekdays, weekly_slots, due_at)
        values ($1, $2, 'weekly_schedule', array['monday','wednesday'],
          '[{"day_of_week":"monday","start_time":"18:30","end_time":"20:00"}]'::jsonb,
          now() + interval '1 day')`,
        [state.engagementId, ACTORS.tutor],
      ),
    );

    // UC-11 view tutor_schedule_overview: verified Tutor Mode sees 1; SAME tutor in Learner Mode sees 0;
    // separate Learner sees 0; anon denied!
    const tutorSched = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("select engagement_id, grade from public.tutor_schedule_overview"),
    );
    assert.equal(tutorSched.rows.length, 1);
    assert.equal(tutorSched.rows[0].grade, "grade_12");

    await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("update public.profiles set active_role = 'learner' where id = $1", [ACTORS.tutor]),
    );
    const sameTutorLearnerModeSched = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("select engagement_id from public.tutor_schedule_overview"),
    );
    assert.equal(
      sameTutorLearnerModeSched.rows.length,
      0,
      "Same verified tutor switched to learner mode must see 0 rows in tutor_schedule_overview",
    );
    await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("update public.profiles set active_role = 'tutor' where id = $1", [ACTORS.tutor]),
    );

    const learnerSched = await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query("select engagement_id from public.tutor_schedule_overview"),
    );
    assert.equal(learnerSched.rows.length, 0);
    await expectDenied(db, "anon", null, "select * from public.tutor_schedule_overview");

    // Tutor opens insurance ticket + attaches evidence under own prefix; otherLearner denied
    const tktRes = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query(
        `insert into public.support_tickets (engagement_id, opened_by, category, description)
        values ($1, $2, 'insurance', 'Class cancelled within 30 days') returning id`,
        [state.engagementId, ACTORS.tutor],
      ),
    );
    state.ticketId = tktRes.rows[0].id;

    await expectDenied(
      db,
      "authenticated",
      ACTORS.otherLearner,
      `insert into public.support_tickets (engagement_id, opened_by, category, description)
      values ($1, $2, 'general', 'Intruder')`,
      [state.engagementId, ACTORS.otherLearner],
    );

    const refEvidencePath = `${ACTORS.tutor}/proof_1.png`;
    const orphanEvidencePath = `${ACTORS.tutor}/orphan_1.png`;
    await asRole(db, "authenticated", ACTORS.tutor, async () => {
      await db.query("insert into storage.objects (bucket_id, name) values ('insurance-evidence', $1)", [
        refEvidencePath,
      ]);
      await db.query("insert into storage.objects (bucket_id, name) values ('insurance-evidence', $1)", [
        orphanEvidencePath,
      ]);
      await db.query(
        "insert into public.ticket_evidence (ticket_id, storage_path, uploaded_by) values ($1, $2, $3)",
        [state.ticketId, refEvidencePath, ACTORS.tutor],
      );
    });

    // Storage DELETE: orphan deleted, referenced evidence protected!
    const delOrphan = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("delete from storage.objects where bucket_id = 'insurance-evidence' and name = $1 returning id", [
        orphanEvidencePath,
      ]),
    );
    assert.equal(delOrphan.rows.length, 1);
    const delRef = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("delete from storage.objects where bucket_id = 'insurance-evidence' and name = $1 returning id", [
        refEvidencePath,
      ]),
    );
    assert.equal(delRef.rows.length, 0);

    // Non-admin DENIED updating ticket status (0 rows updated by RLS USING), creating arbitration_decisions, payouts, or insurance_claims
    const nonAdminUpdTicket = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("update public.support_tickets set status = 'resolved' where id = $1 returning id", [state.ticketId]),
    );
    assert.equal(nonAdminUpdTicket.rows.length, 0);
    const tktStatusStillOpen = await db.query("select status from public.support_tickets where id = $1", [
      state.ticketId,
    ]);
    assert.equal(tktStatusStillOpen.rows[0].status, "open");
    await expectDenied(
      db,
      "authenticated",
      ACTORS.tutor,
      `insert into public.arbitration_decisions (ticket_id, decided_by, outcome, reason)
      values ($1, $2, 'approve_insurance_refund', 'Self approve')`,
      [state.ticketId, ACTORS.tutor],
    );
    await expectDenied(
      db,
      "authenticated",
      ACTORS.tutor,
      `insert into public.insurance_claims (
        engagement_id, ticket_id, claimant_id, reason, official_start_date, coverage_end_at,
        sessions_taught, tuition_per_session_vnd, fee_paid_vnd, commission_rate, calculated_refund_vnd
      ) values ($1, $2, $3, 'Forge', '2026-12-01', '2026-12-31T16:59:00Z', 0, 300000, 840000, 0.35, 840000)`,
      [state.engagementId, state.ticketId, ACTORS.tutor],
    );

    // Admin (User JWT, NO service_role) creates arbitration_decision + payout + resolves ticket
    const decRes = await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query(
        `insert into public.arbitration_decisions (ticket_id, decided_by, outcome, reason)
        values ($1, $2, 'approve_insurance_refund', 'Verified objective cancellation') returning id`,
        [state.ticketId, ACTORS.admin],
      ),
    );
    state.decisionId = decRes.rows[0].id;

    const payRes = await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query(
        `insert into public.payouts (decision_id, kind, amount_vnd, status)
        values ($1, 'insurance_refund', 630000, 'approved') returning id`,
        [state.decisionId],
      ),
    );
    state.payoutId = payRes.rows[0].id;

    // Payouts + all 4 brokerage/deposit tables: visible in Tutor Mode & to Admin; HIDDEN from Learner and from same Tutor in Learner Mode
    const financialTables = [
      "payment_obligations",
      "payment_sessions",
      "payment_ledger",
      "deposit_refunds",
      "payouts",
    ];
    for (const tbl of financialTables) {
      const learnerRows = await asRole(db, "authenticated", ACTORS.learner, () =>
        db.query(`select id from public.${tbl}`),
      );
      assert.equal(learnerRows.rows.length, 0, `Learner should see 0 rows in ${tbl}`);

      const tutorModeRows = await asRole(db, "authenticated", ACTORS.tutor, () =>
        db.query(`select id from public.${tbl}`),
      );
      assert.equal(tutorModeRows.rows.length, 1, `Verified tutor in tutor mode should see 1 row in ${tbl}`);

      const adminRows = await asRole(db, "authenticated", ACTORS.admin, () =>
        db.query(`select id from public.${tbl}`),
      );
      assert.equal(adminRows.rows.length, 1, `Admin should see 1 row in ${tbl}`);
    }

    // Same tutor account switches active_role -> 'learner': MUST see 0 rows across all 5 financial tables
    await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("update public.profiles set active_role = 'learner' where id = $1", [ACTORS.tutor]),
    );
    for (const tbl of financialTables) {
      const tutorInLearnerMode = await asRole(db, "authenticated", ACTORS.tutor, () =>
        db.query(`select id from public.${tbl}`),
      );
      assert.equal(
        tutorInLearnerMode.rows.length,
        0,
        `Same tutor switched to learner mode must see 0 rows in ${tbl}`,
      );
    }
    await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("update public.profiles set active_role = 'tutor' where id = $1", [ACTORS.tutor]),
    );

    // Admin marks ticket resolved -> Tutor & Learner DENIED attaching late evidence!
    await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query("update public.support_tickets set status = 'resolved' where id = $1", [state.ticketId]),
    );
    await expectDenied(
      db,
      "authenticated",
      ACTORS.tutor,
      "insert into public.ticket_evidence (ticket_id, storage_path, uploaded_by) values ($1, $2, $3)",
      [state.ticketId, `${ACTORS.tutor}/after_close.png`, ACTORS.tutor],
    );

    // get_released_engagement_contact: Tutor reads while active; DENIED once engagement is cancelled!
    const contactActive = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("select full_address, learner_contact_phone from public.get_released_engagement_contact($1)", [
        state.engagementId,
      ]),
    );
    assert.equal(contactActive.rows.length, 1);
    assert.equal(contactActive.rows[0].full_address, "123/45 Secret Home Address, Quan 5");

    await asRole(db, "service_role", null, () =>
      db.query("update public.class_engagements set status = 'cancelled' where id = $1", [state.engagementId]),
    );
    const contactCancelled = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("select * from public.get_released_engagement_contact($1)", [state.engagementId]),
    );
    assert.equal(contactCancelled.rows.length, 0);

    // Admin and Learner still retain read access after cancellation
    const adminContact = await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query("select full_address from public.get_released_engagement_contact($1)", [state.engagementId]),
    );
    assert.equal(adminContact.rows.length, 1);

    // Same tutor account after suspension (auto-syncs is_tutor = false, active_role = 'learner'):
    // MUST see 0 rows across all 5 financial tables AND tutor_schedule_overview, while Admin still sees all financial rows!
    await asRole(db, "service_role", null, () =>
      db.query(
        "update public.tutor_profiles set verification_status = 'suspended', suspended_reason = 'Tam ngung kiem tra bao mat' where account_id = $1",
        [ACTORS.tutor],
      ),
    );
    const suspendedTutorSched = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("select engagement_id from public.tutor_schedule_overview"),
    );
    assert.equal(suspendedTutorSched.rows.length, 0, "Same tutor after suspension must see 0 rows in tutor_schedule_overview");
    for (const tbl of financialTables) {
      const suspendedTutorRows = await asRole(db, "authenticated", ACTORS.tutor, () =>
        db.query(`select id from public.${tbl}`),
      );
      assert.equal(
        suspendedTutorRows.rows.length,
        0,
        `Same tutor after suspension must see 0 rows in ${tbl}`,
      );

      const adminStillReads = await asRole(db, "authenticated", ACTORS.admin, () =>
        db.query(`select id from public.${tbl}`),
      );
      assert.equal(adminStillReads.rows.length, 1, `Admin must still see 1 row in ${tbl} after tutor suspension`);
    }
  });

  await t.test("6. Service-role-only internal tables (email_notifications & tuition_request_events)", async () => {
    for (const tbl of ["email_notifications", "tuition_request_events"]) {
      await expectDenied(db, "anon", null, `select * from public.${tbl}`);
      await expectDenied(db, "authenticated", ACTORS.learner, `select * from public.${tbl}`);
      await expectDenied(db, "authenticated", ACTORS.tutor, `select * from public.${tbl}`);
      await expectDenied(db, "authenticated", ACTORS.admin, `select * from public.${tbl}`);
    }

    // service_role has full access and deduplication works
    await asRole(db, "service_role", null, async () => {
      const evt = await db.query("select id from public.tuition_request_events limit 1");
      assert.equal(evt.rows.length, 1);
      await db.query(
        `insert into public.email_notifications (
          source_event_id, source_event_type, recipient_id, recipient_email, template_key
        ) values ($1, 'candidate_selected', $2, 'tutor@tutorbridge.test', 'tpl_selected')`,
        [evt.rows[0].id, ACTORS.tutor],
      );
      await assert.rejects(db.query(
        `insert into public.email_notifications (
          source_event_id, source_event_type, recipient_id, recipient_email, template_key
        ) values ($1, 'candidate_selected', $2, 'tutor@tutorbridge.test', 'tpl_selected')`,
        [evt.rows[0].id, ACTORS.tutor],
      ), /duplicate key|unique constraint/i);
    });
  });

  await t.test("7. Pre-Migration-7 suspended tutor backfill & Migration 7 idempotency", async () => {
    const preDb = await bootstrapDatabase(MIGRATION_FILES.slice(0, 6));
    try {
      // Create & approve a tutor under Migrations 1..6 (before Migration 7 trigger exists)
      const preApp = await asRole(preDb, "authenticated", ACTORS.suspendedTutor, () =>
        preDb.query(
          `insert into public.tutor_applications (
            application_code, account_id, declared_full_name, application_phone, application_email,
            applicant_group, institution, academic_details, proposed_subjects, proposed_grade_levels,
            proposed_hourly_rate_vnd, teaching_formats, teaching_areas, bio, teaching_methods
          ) values (
            'APP-PRE-M7-001', $1, 'Pre M7 Suspended', '0905554444', 'suspended@tutorbridge.test',
            'student', 'HCMUS', 'Year 3', array['Toan'], array['grade_11'],
            180000, array['online'], array[]::text[], 'Bio', 'Methods'
          ) returning id`,
          [ACTORS.suspendedTutor],
        ),
      );
      const preProf = await asRole(preDb, "authenticated", ACTORS.admin, () =>
        preDb.query("select public.approve_tutor_application($1, 1, gen_random_uuid()) as id", [preApp.rows[0].id]),
      );
      await asRole(preDb, "authenticated", ACTORS.suspendedTutor, () =>
        preDb.query("update public.profiles set active_role = 'tutor' where id = $1", [ACTORS.suspendedTutor]),
      );

      // Suspend tutor BEFORE Migration 7 -> reproduces drifted state (verification_status='suspended' while is_tutor=true)
      await asRole(preDb, "service_role", null, () =>
        preDb.query("update public.tutor_profiles set verification_status = 'suspended' where id = $1", [
          preProf.rows[0].id,
        ]),
      );
      const drifted = await preDb.query(
        `select p.is_tutor, p.active_role, tp.verification_status
         from public.profiles p
         join public.tutor_profiles tp on tp.account_id = p.id
         where p.id = $1`,
        [ACTORS.suspendedTutor],
      );
      assert.equal(drifted.rows[0].verification_status, "suspended");
      assert.equal(drifted.rows[0].is_tutor, true);
      assert.equal(drifted.rows[0].active_role, "tutor");

      // Apply Migration 7 (and replay a second time to verify idempotency)
      const m7Sql = fs.readFileSync(path.join(migrationsDir, MIGRATION_FILES[6]), "utf8");
      await preDb.exec(m7Sql);
      await preDb.exec(m7Sql);

      // Backfill MUST have synced profiles.is_tutor = false and active_role = 'learner'
      const fixed = await preDb.query(
        `select p.is_tutor, p.active_role, tp.verification_status
         from public.profiles p
         join public.tutor_profiles tp on tp.account_id = p.id
         where p.id = $1`,
        [ACTORS.suspendedTutor],
      );
      assert.equal(fixed.rows[0].verification_status, "suspended");
      assert.equal(fixed.rows[0].is_tutor, false);
      assert.equal(fixed.rows[0].active_role, "learner");

      // Backfilled suspended tutor cannot switch back to tutor mode or update tutor_profiles
      await expectDenied(
        preDb,
        "authenticated",
        ACTORS.suspendedTutor,
        "update public.profiles set active_role = 'tutor' where id = $1",
        [ACTORS.suspendedTutor],
        /profiles_authorized_role|violates check constraint|row-level security/i,
      );
      const updSuspended = await asRole(preDb, "authenticated", ACTORS.suspendedTutor, () =>
        preDb.query("update public.tutor_profiles set hourly_rate_vnd = 999000 where id = $1 returning id", [
          preProf.rows[0].id,
        ]),
      );
      assert.equal(updSuspended.rows.length, 0);
      const schedSuspended = await asRole(preDb, "authenticated", ACTORS.suspendedTutor, () =>
        preDb.query("select engagement_id from public.tutor_schedule_overview"),
      );
      assert.equal(schedSuspended.rows.length, 0);
    } finally {
      await preDb.close();
    }
  });

  await t.test("8. Migration 8: pre_start 19-A1, 17a-A6 lock, pause/reopen, payment exceptions & RPC concurrency", async () => {
    for (const signature of [
      "public.submit_insurance_claim(uuid,text,smallint,timestamp with time zone)",
      "public.decide_support_ticket(uuid,text,text)",
    ]) {
      const result = await db.query("select to_regprocedure($1) as rpc", [signature]);
      assert.equal(result.rows[0].rpc, null, `Legacy RPC must not exist: ${signature}`);
    }
    // Restore ACTORS.tutor verified tutor status (Test 5 ended by suspending ACTORS.tutor)
    await asRole(db, "service_role", null, async () => {
      await db.query("update public.tutor_profiles set verification_status = 'verified' where account_id = $1", [
        ACTORS.tutor,
      ]);
      await db.query("update public.profiles set is_tutor = true, active_role = 'tutor' where id = $1", [
        ACTORS.tutor,
      ]);
    });

    // 8a. Fresh pre_start 19-A1 engagement & claim without fabricating official_start_date.
    // Freeze clock deterministically outside pilot window so standard 0.35 rate & quote remain invariant across calendar days.
    const STANDARD_TIMESTAMP_ISO = "2026-11-15T05:00:00Z";
    const standardQuote = computeExpectedPrepaidQuote(250000, 2, STANDARD_TIMESTAMP_ISO);
    assert.equal(standardQuote.inPilotWindow, false);
    assert.equal(standardQuote.monthlyVnd, 2000000);
    assert.equal(standardQuote.feeDueVnd, 700000);

    await withFixedNow(STANDARD_TIMESTAMP_ISO, async () => {
      let m8Ids = {};
      await asRole(db, "service_role", null, async () => {
        const req2 = await db.query(
          `insert into public.tuition_requests (
            user_id, title, subject, grade, budget, price_unit, schedule_type,
            sessions_per_week, session_minutes, learning_mode, public_street, district, public_area
          ) values (
            $1, 'Lop Vat Ly 11 pre-start', 'Vat Ly', 'grade_11', 250000, 'session', 'flexible',
            2, 90, 'online', '', 'Quan 1', 'Quan 1'
          ) returning id`,
          [ACTORS.learner],
        );
        await db.query(
          `insert into public.availability_slots (request_id, day_of_week, start_time, end_time)
           values ($1, 'tuesday', '18:00', '20:00'), ($1, 'friday', '18:00', '20:00')`,
          [req2.rows[0].id],
        );
        const appReserveOld = await db.query(
          `insert into public.class_applications (request_id, tutor_id, status)
           values ($1, $2, 'pending') returning id`,
          [req2.rows[0].id, ACTORS.suspendedTutor],
        );
        await db.query("update public.class_applications set status = 'closed_unselected' where id = $1", [
          appReserveOld.rows[0].id,
        ]);
        const appReserveEligible = await db.query(
          `insert into public.class_applications (request_id, tutor_id, status)
           values ($1, $2, 'pending') returning id`,
          [req2.rows[0].id, ACTORS.applicant],
        );
        const appSelected = await db.query(
          `insert into public.class_applications (request_id, tutor_id, status)
           values ($1, $2, 'pending') returning id`,
          [req2.rows[0].id, ACTORS.tutor],
        );
        await db.query("update public.class_applications set status = 'selected', selected_at = now() where id = $1", [
          appSelected.rows[0].id,
        ]);
        m8Ids = {
          req2Id: req2.rows[0].id,
          appReserveOldId: appReserveOld.rows[0].id,
          appReserveEligibleId: appReserveEligible.rows[0].id,
          appSelectedId: appSelected.rows[0].id,
        };
      });

      // Provision engagement via ensure_engagement_for_application & commit_engagement_plan (verified payout exists)
      const engRes = await asRole(db, "authenticated", ACTORS.tutor, () =>
        db.query("select public.ensure_engagement_for_application($1) as id", [m8Ids.appSelectedId]),
      );
      m8Ids.engId = engRes.rows[0].id;

      // Verify persisted engagement snapshot matches independent quote calculation
      const engSnap = await asRole(db, "authenticated", ACTORS.tutor, () =>
        db.query(
          "select monthly_tuition_vnd, commission_rate, fee_due_vnd from public.class_engagements where id = $1",
          [m8Ids.engId],
        ),
      );
      assert.equal(Number(engSnap.rows[0].monthly_tuition_vnd), standardQuote.monthlyVnd);
      assert.equal(Number(engSnap.rows[0].commission_rate), standardQuote.rate);
      assert.equal(Number(engSnap.rows[0].fee_due_vnd), standardQuote.feeDueVnd);

      // Learner mode blocked on commit_engagement_plan
      await asRole(db, "authenticated", ACTORS.tutor, () =>
        db.query("update public.profiles set active_role = 'learner' where id = $1", [ACTORS.tutor]),
      );
      await expectDenied(
        db,
        "authenticated",
        ACTORS.tutor,
        "select public.commit_engagement_plan($1, gen_random_uuid(), 'prepaid', $2, $3)",
        [m8Ids.engId, standardQuote.monthlyVnd, standardQuote.feeDueVnd],
        /Tutor Mode required/i,
      );
      await asRole(db, "authenticated", ACTORS.tutor, () =>
        db.query("update public.profiles set active_role = 'tutor' where id = $1", [ACTORS.tutor]),
      );

      const opCommit = "11111111-1111-4111-8111-111111111111";
      const planOut = await asRole(db, "authenticated", ACTORS.tutor, () =>
        db.query("select public.commit_engagement_plan($1, $2, 'prepaid', $3, $4) as res", [
          m8Ids.engId,
          opCommit,
          standardQuote.monthlyVnd,
          standardQuote.feeDueVnd,
        ]),
      );
      const obId = planOut.rows[0].res.obligation_id;
      // Idempotent retry with same operation_id returns deduplicated: true
      const planRetry = await asRole(db, "authenticated", ACTORS.tutor, () =>
        db.query("select public.commit_engagement_plan($1, $2, 'prepaid', $3, $4) as res", [
          m8Ids.engId,
          opCommit,
          standardQuote.monthlyVnd,
          standardQuote.feeDueVnd,
        ]),
      );
      assert.equal(planRetry.rows[0].res.deduplicated, true);

      // Settle full prepaid fee -> mark assigned -> eligible reserve closed with closed_by_assignment_id
      await asRole(db, "service_role", null, async () => {
        const s2 = await db.query(
          `insert into public.payment_sessions (obligation_id, payment_due_at, reference, amount_vnd, status)
           values ($1, now() + interval '15 minutes', 'TB-M8-FEE-001', $2, 'paid') returning id`,
          [obId, standardQuote.feeDueVnd],
        );
        await db.query(
          `insert into public.payment_ledger (obligation_id, session_id, provider_transaction_id, bank_completed_at, reconciled_at, amount_received_vnd, status)
           values ($1, $2, 'SEPAY-M8-001', now(), now(), $3, 'matched')`,
          [obId, s2.rows[0].id, standardQuote.feeDueVnd],
        );
        await db.query("update public.payment_obligations set status = 'paid' where id = $1", [obId]);
        await db.query("update public.class_engagements set status = 'assigned', assigned_at = now(), contact_released_at = now() where id = $1", [
          m8Ids.engId,
        ]);
        await db.query("update public.class_applications set status = 'assigned' where id = $1", [m8Ids.appSelectedId]);
      });

      // 8b. 17a-A6: first schedule report succeeds on active engagement, duplicate submitted schedule_reports MUST fail
      await asRole(db, "authenticated", ACTORS.tutor, () =>
        db.query(
          `insert into public.schedule_reports (engagement_id, reported_by, report_kind, weekly_weekdays, due_at)
           values ($1, $2, 'weekly_schedule', array['tuesday','friday'], now() + interval '1 day')`,
          [m8Ids.engId, ACTORS.tutor],
        ),
      );
      const overviewAfterReport = await asRole(db, "authenticated", ACTORS.tutor, () =>
        db.query("select weekly_weekdays, schedule_report_id from public.tutor_schedule_overview where engagement_id = $1", [m8Ids.engId]),
      );
      assert.equal(overviewAfterReport.rows.length, 1);
      assert.ok(overviewAfterReport.rows[0].schedule_report_id);
      assert.deepEqual(overviewAfterReport.rows[0].weekly_weekdays, ["tuesday", "friday"]);
      await expectDenied(
        db,
        "authenticated",
        ACTORS.tutor,
        `insert into public.schedule_reports (engagement_id, reported_by, report_kind, weekly_weekdays, due_at)
         values ($1, $2, 'weekly_schedule', array['tuesday','friday'], now() + interval '1 day')`,
        [m8Ids.engId, ACTORS.tutor],
        /schedule_reports_one_submitted_per_engagement|duplicate key/i,
      );

      // Verify fabricated start date on pre_start claim is rejected
      await expectDenied(
        db,
        "authenticated",
        ACTORS.tutor,
        "select public.submit_insurance_claim($1, gen_random_uuid(), 'pre_start', 'Huy truoc buoi 1', '2026-12-01', null, 0::smallint, array[]::text[])",
        [m8Ids.engId],
        /must not record official_start_date/i,
      );

      // Valid pre_start 19-A1 submission succeeds with NULL official_start_date and 100% fee refund
      const opClaim = "22222222-2222-4222-8222-222222222222";
      const preStartRes = await asRole(db, "authenticated", ACTORS.tutor, () =>
        db.query(
          "select public.submit_insurance_claim($1, $2, 'pre_start', 'Phu huynh chuyen cho o truoc buoi 1', null, null, 0::smallint, array[]::text[]) as res",
          [m8Ids.engId, opClaim],
        ),
      );
      assert.equal(preStartRes.rows[0].res.calculated_refund_vnd, standardQuote.feeDueVnd);
      assert.equal(preStartRes.rows[0].res.claim_kind, "pre_start");
      const m8TicketId = preStartRes.rows[0].res.ticket_id;

      // Duplicate claim on same engagement (even new operation_id) rejected per 19-A4
      await expectDenied(
        db,
        "authenticated",
        ACTORS.tutor,
        "select public.submit_insurance_claim($1, gen_random_uuid(), 'pre_start', 'Duplicate', null, null, 0::smallint, array[]::text[])",
        [m8Ids.engId],
        /19-A4|already exists/i,
      );

      // Admin approves pre_start refund WITH Learner reopen consent -> payout created (approved, NOT completed), official_start_date stays NULL, ONLY appReserveEligible restored!
      const opDec = "33333333-3333-4333-8333-333333333333";
      const adminDec = await asRole(db, "authenticated", ACTORS.admin, () =>
        db.query(
          "select public.record_arbitration_decision($1, $2, 'approve_insurance_refund', 'Xac nhan huy truoc buoi 1', null, 0::smallint, null, true, false) as res",
          [m8TicketId, opDec],
        ),
      );
      assert.equal(adminDec.rows[0].res.ticket_status, "resolved");
      assert.equal(adminDec.rows[0].res.engagement_status, "cancelled");
      const m8PayoutId = adminDec.rows[0].res.payout_id;

      // 22-A3: Concurrent second Admin decision (even reject / no_payout) on resolved ticket MUST fail
      await expectDenied(
        db,
        "authenticated",
        ACTORS.admin,
        "select public.record_arbitration_decision($1, gen_random_uuid(), 'reject', 'Late second click', null, null, null, false, false)",
        [m8TicketId],
        /22-A3|already resolved/i,
      );

      const claimCheck = await db.query(
        "select claim_kind, official_start_date, coverage_end_at, start_date_source from public.insurance_claims where ticket_id = $1",
        [m8TicketId],
      );
      assert.equal(claimCheck.rows[0].official_start_date, null);
      assert.equal(claimCheck.rows[0].coverage_end_at, null);
      assert.equal(claimCheck.rows[0].start_date_source, "none");

      // 22-A5 check: appReserveEligible returned to 'pending', while appReserveOld stayed 'closed_unselected'!
      const appStates = await db.query(
        "select id, status from public.class_applications where request_id = $1",
        [m8Ids.req2Id],
      );
      const byId = Object.fromEntries(appStates.rows.map((r) => [r.id, r.status]));
      assert.equal(byId[m8Ids.appReserveEligibleId], "pending");
      assert.equal(byId[m8Ids.appReserveOldId], "closed_unselected");
      assert.equal(byId[m8Ids.appSelectedId], "closed_unselected");

      // Manual payout completion requires admin prefix + non-empty reference, then marks completed
      const opPayoutComplete = "44444444-4444-4444-8444-444444444444";
      const proofPath = `${ACTORS.admin}/m8-payout-proof.png`;
      const compRes = await asRole(db, "authenticated", ACTORS.admin, () =>
        db.query("select public.complete_manual_disbursement('payout', $1, $2, 'FT-M8-999001', $3) as res", [
          m8PayoutId,
          opPayoutComplete,
          proofPath,
        ]),
      );
      assert.equal(compRes.rows[0].res.status, "completed");

      // 8c. Standalone payment_exception_dispositions RLS (X2-DB-05 Tutor Mode vs Learner vs Admin) & recruitment_paused_at gate
      await asRole(db, "service_role", null, async () => {
        const exLed = await db.query(
          `insert into public.payment_ledger (obligation_id, provider_transaction_id, bank_completed_at, reconciled_at, amount_received_vnd, status, exception_reason)
           values ($1, 'SEPAY-M8-LATE-001', now(), now(), $2, 'exception', 'late') returning id`,
          [obId, standardQuote.feeDueVnd],
        );
        m8Ids.exLedgerId = exLed.rows[0].id;
        await db.query(
          "update public.tuition_requests set recruitment_paused_at = now(), recruitment_pause_reason = 'selection_expired' where id = $1",
          [m8Ids.req2Id],
        );
      });

      // While recruitment_paused_at is set, Learner is denied and Admin CANNOT select another candidate
      await expectDenied(
        db,
        "authenticated",
        ACTORS.learner,
        "select public.select_tuition_candidate($1)",
        [m8Ids.appReserveEligibleId],
        /Administrator privileges required/i,
      );
      await expectDenied(
        db,
        "authenticated",
        ACTORS.admin,
        "select public.select_tuition_candidate($1)",
        [m8Ids.appReserveEligibleId],
        /Recruitment is paused/i,
      );

      const dispRes = await asRole(db, "authenticated", ACTORS.admin, () =>
        db.query(
          "select public.resolve_payment_exception($1, gen_random_uuid(), 'refund_unapplied_transfer', 'Hoan tien chuyen tre', $2, false, 'Admin verified') as res",
          [m8Ids.exLedgerId, standardQuote.feeDueVnd],
        ),
      );
      assert.equal(dispRes.rows[0].res.status, "approved");

      // Learner sees 0 rows in payment_exception_dispositions; Tutor in Tutor Mode sees 1 row; Tutor in Learner Mode sees 0 rows
      const exLearner = await asRole(db, "authenticated", ACTORS.learner, () =>
        db.query("select id from public.payment_exception_dispositions"),
      );
      assert.equal(exLearner.rows.length, 0);
      const exTutor = await asRole(db, "authenticated", ACTORS.tutor, () =>
        db.query("select id from public.payment_exception_dispositions"),
      );
      assert.equal(exTutor.rows.length, 1);

      // 8d. Deterministic pilot-window boundary & 18-A12 stale quote verification:
      // Provision a second engagement at fixed pilot timestamp (2026-12-15 ICT -> 0.3000 rate),
      // verify stale 0.3500 quote is rejected with 18-A12 and refreshed 0.3000 quote commits cleanly.
      const PILOT_TIMESTAMP_ISO = "2026-12-15T05:00:00Z";
      const pilotQuote = computeExpectedPrepaidQuote(250000, 2, PILOT_TIMESTAMP_ISO);
      assert.equal(pilotQuote.inPilotWindow, true);
      assert.equal(pilotQuote.feeDueVnd, 600000);

      await withFixedNow(PILOT_TIMESTAMP_ISO, async () => {
        let pilotAppId;
        await asRole(db, "service_role", null, async () => {
          const req3 = await db.query(
            `insert into public.tuition_requests (
              user_id, title, subject, grade, budget, price_unit, schedule_type,
              sessions_per_week, session_minutes, learning_mode, public_street, district, public_area
            ) values (
              $1, 'Lop Vat Ly 11 pilot check', 'Vat Ly', 'grade_11', 250000, 'session', 'flexible',
              2, 90, 'online', '', 'Quan 1', 'Quan 1'
            ) returning id`,
            [ACTORS.learner],
          );
          await db.query(
            `insert into public.availability_slots (request_id, day_of_week, start_time, end_time)
             values ($1, 'tuesday', '18:00', '20:00'), ($1, 'friday', '18:00', '20:00')`,
            [req3.rows[0].id],
          );
          const pilotApp = await db.query(
            `insert into public.class_applications (request_id, tutor_id, status)
             values ($1, $2, 'pending') returning id`,
            [req3.rows[0].id, ACTORS.tutor],
          );
          await db.query(
            "update public.class_applications set status = 'selected', selected_at = now() where id = $1",
            [pilotApp.rows[0].id],
          );
          pilotAppId = pilotApp.rows[0].id;
        });

        const pilotEngRes = await asRole(db, "authenticated", ACTORS.tutor, () =>
          db.query("select public.ensure_engagement_for_application($1) as id", [pilotAppId]),
        );
        const pilotEngId = pilotEngRes.rows[0].id;

        await expectDenied(
          db,
          "authenticated",
          ACTORS.tutor,
          "select public.commit_engagement_plan($1, gen_random_uuid(), 'prepaid', $2, $3)",
          [pilotEngId, standardQuote.monthlyVnd, standardQuote.feeDueVnd],
          /18-A12/,
        );

        const pilotCommit = await asRole(db, "authenticated", ACTORS.tutor, () =>
          db.query("select public.commit_engagement_plan($1, gen_random_uuid(), 'prepaid', $2, $3) as res", [
            pilotEngId,
            pilotQuote.monthlyVnd,
            pilotQuote.feeDueVnd,
          ]),
        );
        assert.equal(Number(pilotCommit.rows[0].res.amount_due_vnd), pilotQuote.feeDueVnd);
      });
    });
  });

  await t.test("9. Migration #16 UC-09.2 Tutor Suspension, Reinstatement & UC-22 Referral RLS/RPCs", async () => {
    const m16Db = await bootstrapDatabase();
    try {
      let tutorProfileId;
      let revisionId;
      let tuitionRequestId;
      let tDismissId;
      let tSuspendId;
      let tAlreadySuspId;

      await asRole(m16Db, "service_role", null, async () => {
        const appRes = await m16Db.query(
          `insert into public.tutor_applications (
            application_code, account_id, declared_full_name, application_phone, application_email,
            applicant_group, institution, academic_details, proposed_subjects, proposed_grade_levels,
            proposed_hourly_rate_vnd, teaching_formats, teaching_areas, bio, teaching_methods, status
          ) values (
            'APP-M16-001', $1, 'Gia Su M16', '0908889999', 'tutor@tutorbridge.test',
            'student', 'HCMUS', 'Nam 4 CNTT', array['Toan'], array['grade_10'],
            null, array['online'], array[]::text[], 'Gioi thieu chi tiet', 'Phuong phap truc quan', 'approved'
          ) returning id`,
          [ACTORS.tutor],
        );

        const profRes = await m16Db.query(
          `insert into public.tutor_profiles (
            account_id, verification_status, current_application_id, is_public,
            teaching_formats, teaching_areas, approved_applicant_group, approved_institution,
            approved_academic_details, approved_subjects, approved_grade_levels,
            approved_bio, approved_teaching_methods
          ) values (
            $1, 'verified', $2, true,
            array['online'], array[]::text[], 'student', 'HCMUS',
            'Nam 4 CNTT', array['Toan'], array['grade_10'],
            'Gioi thieu chi tiet', 'Phuong phap truc quan'
          ) returning id`,
          [ACTORS.tutor, appRes.rows[0].id],
        );
        tutorProfileId = profRes.rows[0].id;

        await m16Db.query("update public.profiles set is_tutor = true, active_role = 'tutor' where id = $1", [
          ACTORS.tutor,
        ]);

        const otherAppRes = await m16Db.query(
          `insert into public.tutor_applications (
            application_code, account_id, declared_full_name, application_phone, application_email,
            applicant_group, institution, academic_details, proposed_subjects, proposed_grade_levels,
            proposed_hourly_rate_vnd, teaching_formats, teaching_areas, bio, teaching_methods, status
          ) values (
            'APP-M16-OTHER', $1, 'Gia Su Khac M16', '0908887777', 'applicant@tutorbridge.test',
            'student', 'HCMUS', 'Nam 3 CNTT', array['Ly'], array['grade_11'],
            null, array['online'], array[]::text[], 'Gioi thieu chi tiet', 'Phuong phap truc quan', 'approved'
          ) returning id`,
          [ACTORS.applicant],
        );

        await m16Db.query(
          `insert into public.tutor_profiles (
            account_id, verification_status, current_application_id, is_public,
            teaching_formats, teaching_areas, approved_applicant_group, approved_institution,
            approved_academic_details, approved_subjects, approved_grade_levels,
            approved_bio, approved_teaching_methods
          ) values (
            $1, 'verified', $2, true,
            array['online'], array[]::text[], 'student', 'HCMUS',
            'Nam 3 CNTT', array['Ly'], array['grade_11'],
            'Gioi thieu chi tiet', 'Phuong phap truc quan'
          )`,
          [ACTORS.applicant, otherAppRes.rows[0].id],
        );

        const revRes = await m16Db.query(
          `insert into public.tutor_profile_revisions (
            tutor_profile_id, account_id, revision_kind, proposed_applicant_group,
            proposed_institution, proposed_academic_details, proposed_subjects,
            proposed_grade_levels, proposed_bio, proposed_teaching_methods,
            proposed_strengths, proposed_has_experience, status
          ) values (
            $1, $2, 'profile_update', 'student',
            'HCMUS', 'Nam 4 CNTT', array['Toan'],
            array['grade_10'], 'Gioi thieu moi', 'Phuong phap moi',
            '', false, 'pending'
          ) returning id`,
          [tutorProfileId, ACTORS.tutor],
        );
        revisionId = revRes.rows[0].id;

        const reqRes = await m16Db.query(
          `insert into public.tuition_requests (
            user_id, title, subject, grade, budget, price_unit, schedule_type,
            sessions_per_week, session_minutes, learning_mode, public_street, district, public_area, status
          ) values (
            $1, 'Lop Toan 10 M16', 'Toan', 'grade_10', 220000, 'session', 'flexible',
            2, 90, 'online', '', 'Quan 1', 'Quan 1', 'available'
          ) returning id`,
          [ACTORS.learner],
        );
        tuitionRequestId = reqRes.rows[0].id;
        await m16Db.query(
          `insert into public.availability_slots (request_id, day_of_week, start_time, end_time)
           values ($1, 'monday', '18:00', '20:00'), ($1, 'wednesday', '18:00', '20:00')`,
          [tuitionRequestId],
        );

        const caRes = await m16Db.query(
          `insert into public.class_applications (request_id, tutor_id, status)
           values ($1, $2, 'pending') returning id`,
          [tuitionRequestId, ACTORS.tutor],
        );
        await m16Db.query(
          "update public.class_applications set status = 'selected', selected_at = now() where id = $1",
          [caRes.rows[0].id],
        );
        tDismissId = caRes.rows[0].id;
      });

      const engRes = await asRole(m16Db, "authenticated", ACTORS.tutor, () =>
        m16Db.query("select public.ensure_engagement_for_application($1) as id", [tDismissId]),
      );
      const engId = engRes.rows[0].id;

      await asRole(m16Db, "service_role", null, async () => {
        const tk1 = await m16Db.query(
          `insert into public.support_tickets (engagement_id, opened_by, category, description)
           values ($1, $2, 'trial_dispute', 'Ticket 1 de xuat khong tam ngung') returning id`,
          [engId, ACTORS.learner],
        );
        const tk2 = await m16Db.query(
          `insert into public.support_tickets (engagement_id, opened_by, category, description)
           values ($1, $2, 'trial_dispute', 'Ticket 2 de xuat tam ngung co xac nhan') returning id`,
          [engId, ACTORS.learner],
        );
        const tk3 = await m16Db.query(
          `insert into public.support_tickets (engagement_id, opened_by, category, description)
           values ($1, $2, 'trial_dispute', 'Ticket 3 sau khi gia su da tam ngung') returning id`,
          [engId, ACTORS.learner],
        );
        tDismissId = tk1.rows[0].id;
        tSuspendId = tk2.rows[0].id;
        tAlreadySuspId = tk3.rows[0].id;
      });

      // Check constraint blocks suspended row without suspended_reason
      await assert.rejects(
        asRole(m16Db, "service_role", null, () =>
          m16Db.query(
            "update public.tutor_profiles set verification_status = 'suspended', suspended_reason = '   ' where id = $1",
            [tutorProfileId],
          ),
        ),
        /tutor_profiles_suspended_reason_check|check constraint/i,
      );

      // Non-admins cannot call referral or suspension RPCs or mutate referrals directly
      await expectDenied(
        m16Db,
        "authenticated",
        ACTORS.tutor,
        "select public.create_tutor_suspension_referral($1, $2, $3)",
        [tDismissId, ACTORS.tutor, "Vi pham nghiem trong da xac minh qua tranh chap"],
        /Admin privileges required/i,
      );
      await expectDenied(
        m16Db,
        "authenticated",
        ACTORS.learner,
        "select public.suspend_tutor_profile($1, $2, 0, gen_random_uuid(), null)",
        [tutorProfileId, "Ly do tu nguoi hoc"],
        /Admin privileges required/i,
      );

      // Admin validates reason_summary length (10..1000) and ticket-tutor engagement match
      await expectDenied(
        m16Db,
        "authenticated",
        ACTORS.admin,
        "select public.create_tutor_suspension_referral($1, $2, $3)",
        [tDismissId, ACTORS.tutor, "Qua ngan"],
        /REASON_SUMMARY_INVALID/i,
      );
      await expectDenied(
        m16Db,
        "authenticated",
        ACTORS.admin,
        "select public.create_tutor_suspension_referral($1, $2, $3)",
        [tDismissId, ACTORS.applicant, "Gia su nay khong thuoc lop tranh chap cua ticket nay"],
        /INVALID_REFERRAL_TARGET/i,
      );

      // Admin creates pending referral from UC-22 without changing verification_status or is_tutor
      const createRef1 = await asRole(m16Db, "authenticated", ACTORS.admin, () =>
        m16Db.query(
          "select public.create_tutor_suspension_referral($1, $2, $3) as res",
          [tDismissId, ACTORS.tutor, "Gia su thu them chi phi ngoai quy dinh va tu y huy buoi hoc nhieu lan"],
        ),
      );
      assert.equal(createRef1.rows[0].res.status, "pending");
      assert.equal(createRef1.rows[0].res.deduplicated, false);
      const refDismissId = createRef1.rows[0].res.id;

      // Duplicate referral for the same pending source_ticket_id is idempotent (deduplicated: true)
      const createRef1Dup = await asRole(m16Db, "authenticated", ACTORS.admin, () =>
        m16Db.query(
          "select public.create_tutor_suspension_referral($1, $2, $3) as res",
          [tDismissId, ACTORS.tutor, "Noi dung goi lai trung ticket dang cho xu ly"],
        ),
      );
      assert.equal(createRef1Dup.rows[0].res.id, refDismissId);
      assert.equal(createRef1Dup.rows[0].res.deduplicated, true);

      // Tutor remains verified and active after referral creation
      const tutorCheckAfterRef = await m16Db.query(
        "select verification_status, suspension_version from public.tutor_profiles where id = $1",
        [tutorProfileId],
      );
      assert.equal(tutorCheckAfterRef.rows[0].verification_status, "verified");
      assert.equal(Number(tutorCheckAfterRef.rows[0].suspension_version), 0);

      // Admin-only RLS on public.tutor_suspension_referrals: Admin sees row, Tutor & Learner see 0 rows & cannot write
      const adminRefs = await asRole(m16Db, "authenticated", ACTORS.admin, () =>
        m16Db.query("select id, status from public.tutor_suspension_referrals where source_ticket_id = $1", [
          tDismissId,
        ]),
      );
      assert.equal(adminRefs.rows.length, 1);

      const tutorRefs = await asRole(m16Db, "authenticated", ACTORS.tutor, () =>
        m16Db.query("select id from public.tutor_suspension_referrals where source_ticket_id = $1", [tDismissId]),
      );
      assert.equal(tutorRefs.rows.length, 0);

      const learnerRefs = await asRole(m16Db, "authenticated", ACTORS.learner, () =>
        m16Db.query("select id from public.tutor_suspension_referrals"),
      );
      assert.equal(learnerRefs.rows.length, 0);

      await expectDenied(
        m16Db,
        "authenticated",
        ACTORS.tutor,
        "update public.tutor_suspension_referrals set status = 'dismissed' where id = $1",
        [refDismissId],
      );

      // Stale review_version on dismiss fails with STALE_STATE
      await expectDenied(
        m16Db,
        "authenticated",
        ACTORS.admin,
        "select public.dismiss_tutor_suspension_referral($1, 'Da nhac nho', 99, gen_random_uuid())",
        [refDismissId],
        /STALE_STATE/i,
      );

      // Admin dismisses referral ("Khong tam ngung") -> keeps tutor verified and supports op idempotency
      const dismissOpRes = await asRole(m16Db, "authenticated", ACTORS.admin, () =>
        m16Db.query(
          "select public.dismiss_tutor_suspension_referral($1, 'Da kiem tra, chua du can cu tam ngung', 1, '11111111-1111-4111-8111-111111111111'::uuid) as res",
          [refDismissId],
        ),
      );
      assert.equal(dismissOpRes.rows[0].res.status, "dismissed");
      assert.equal(Number(dismissOpRes.rows[0].res.review_version), 2);

      const dismissReplay = await asRole(m16Db, "authenticated", ACTORS.admin, () =>
        m16Db.query(
          "select public.dismiss_tutor_suspension_referral($1, 'Da kiem tra, chua du can cu tam ngung', 1, '11111111-1111-4111-8111-111111111111'::uuid) as res",
          [refDismissId],
        ),
      );
      assert.equal(dismissReplay.rows[0].res.status, "dismissed");
      assert.equal(dismissReplay.rows[0].res.deduplicated, true);

      // Re-referring the dismissed ticket is rejected with REFERRAL_ALREADY_DECIDED
      await expectDenied(
        m16Db,
        "authenticated",
        ACTORS.admin,
        "select public.create_tutor_suspension_referral($1, $2, $3)",
        [tDismissId, ACTORS.tutor, "Thu tao lai tu ticket da co quyet dinh khong tam ngung"],
        /REFERRAL_ALREADY_DECIDED/i,
      );

      // Create second referral and test suspend_tutor_profile closing pending referrals atomically
      const createRef2 = await asRole(m16Db, "authenticated", ACTORS.admin, () =>
        m16Db.query(
          "select public.create_tutor_suspension_referral($1, $2, $3) as res",
          [tSuspendId, ACTORS.tutor, "Gia su co hanh vi vi pham chinh sach nghiem trong da doi soat"],
        ),
      );
      const refSuspendId = createRef2.rows[0].res.id;

      await expectDenied(
        m16Db,
        "authenticated",
        ACTORS.admin,
        "select public.suspend_tutor_profile($1, '   ', 0, gen_random_uuid(), $2)",
        [tutorProfileId, refSuspendId],
        /SUSPENSION_REASON_REQUIRED/i,
      );
      await expectDenied(
        m16Db,
        "authenticated",
        ACTORS.admin,
        "select public.suspend_tutor_profile($1, 'Ly do tam ngung hop le', 9, gen_random_uuid(), $2)",
        [tutorProfileId, refSuspendId],
        /STALE_STATE/i,
      );

      const suspendOpId = "22222222-2222-4222-8222-222222222222";
      const suspendRes = await asRole(m16Db, "authenticated", ACTORS.admin, () =>
        m16Db.query(
          "select public.suspend_tutor_profile($1, 'Vi pham quy dinh hoc phi va thu tien sai thoa thuan', 0, $2::uuid, $3) as res",
          [tutorProfileId, suspendOpId, refSuspendId],
        ),
      );
      assert.equal(suspendRes.rows[0].res.verification_status, "suspended");
      assert.equal(Number(suspendRes.rows[0].res.suspension_version), 1);

      // Idempotent replay succeeds without bumping version
      const suspendReplay = await asRole(m16Db, "authenticated", ACTORS.admin, () =>
        m16Db.query(
          "select public.suspend_tutor_profile($1, 'Vi pham quy dinh hoc phi va thu tien sai thoa thuan', 0, $2::uuid, $3) as res",
          [tutorProfileId, suspendOpId, refSuspendId],
        ),
      );
      assert.equal(Number(suspendReplay.rows[0].res.suspension_version), 1);

      // Pending referral was atomically closed as 'suspended', and profiles.is_tutor reset to false
      const closedRef = await asRole(m16Db, "authenticated", ACTORS.admin, () =>
        m16Db.query("select status, decision_note from public.tutor_suspension_referrals where id = $1", [
          refSuspendId,
        ]),
      );
      assert.equal(closedRef.rows[0].status, "suspended");
      assert.equal(closedRef.rows[0].decision_note, "Vi pham quy dinh hoc phi va thu tien sai thoa thuan");

      const suspendedActorProfile = await m16Db.query(
        "select is_tutor, active_role from public.profiles where id = $1",
        [ACTORS.tutor],
      );
      assert.equal(suspendedActorProfile.rows[0].is_tutor, false);
      assert.equal(suspendedActorProfile.rows[0].active_role, "learner");

      // Public catalog hides suspended tutor
      const publicBeforeReinstate = await asRole(m16Db, "anon", null, () =>
        m16Db.query("select profile_id from public.public_tutors where profile_id = $1", [
          tutorProfileId,
        ]),
      );
      assert.equal(publicBeforeReinstate.rows.length, 0);

      // New referral on already-suspended tutor rejects with ALREADY_SUSPENDED
      await expectDenied(
        m16Db,
        "authenticated",
        ACTORS.admin,
        "select public.create_tutor_suspension_referral($1, $2, $3)",
        [tAlreadySuspId, ACTORS.tutor, "Gia su da tam ngung nhung co them ticket vi pham moi"],
        /ALREADY_SUSPENDED/i,
      );

      // Revision approval blocked with TUTOR_SUSPENDED while UC-10 application blocked by RLS and UC-07 re-apply allowed
      await expectDenied(
        m16Db,
        "authenticated",
        ACTORS.admin,
        "select public.approve_tutor_profile_revision($1, 1, gen_random_uuid())",
        [revisionId],
        /TUTOR_SUSPENDED/i,
      );

      const req2Res = await asRole(m16Db, "service_role", null, async () => {
        const res = await m16Db.query(
          `insert into public.tuition_requests (
            user_id, title, subject, grade, budget, price_unit, schedule_type,
            sessions_per_week, session_minutes, learning_mode, public_street, district, public_area
          ) values (
            $1, 'Lop Hoa 11 kiem tra tam ngung', 'Hoa', 'grade_11', 200000, 'session', 'flexible',
            2, 90, 'online', '', 'Quan 3', 'Quan 3'
          ) returning id`,
          [ACTORS.learner],
        );
        await m16Db.query(
          `insert into public.availability_slots (request_id, day_of_week, start_time, end_time)
           values ($1, 'tuesday', '18:00', '20:00'), ($1, 'thursday', '18:00', '20:00')`,
          [res.rows[0].id],
        );
        return res;
      });
      await expectDenied(
        m16Db,
        "authenticated",
        ACTORS.tutor,
        "insert into public.class_applications (request_id, tutor_id, status) values ($1, $2, 'pending')",
        [req2Res.rows[0].id, ACTORS.tutor],
      );

      const uc07Reapply = await asRole(m16Db, "authenticated", ACTORS.tutor, () =>
        m16Db.query(
          `insert into public.tutor_applications (
            application_code, account_id, declared_full_name, application_phone, application_email,
            applicant_group, institution, academic_details, proposed_subjects, proposed_grade_levels,
            proposed_hourly_rate_vnd, teaching_formats, teaching_areas, bio, teaching_methods
          ) values (
            'APP-M16-REAPPLY', $1, 'Gia Su M16', '0908889999', 'tutor@tutorbridge.test',
            'student', 'HCMUS', 'Nam 4 CNTT', array['Toan'], array['grade_10'],
            null, array['online'], array[]::text[], 'Dang ky lai sau tam ngung', 'Phuong phap moi'
          ) returning id`,
          [ACTORS.tutor],
        ),
      );
      assert.ok(uc07Reapply.rows[0].id);

      // Reinstatement with wrong suspension_version raises STALE_STATE
      await expectDenied(
        m16Db,
        "authenticated",
        ACTORS.admin,
        "select public.reinstate_tutor_profile($1, 'Da bo sung cam ket', 0, gen_random_uuid())",
        [tutorProfileId],
        /STALE_STATE/i,
      );

      // Valid reinstatement restores verified, profiles.is_tutor=true, and public visibility
      const reinstateOpId = "33333333-3333-4333-8333-333333333333";
      const reinstateRes = await asRole(m16Db, "authenticated", ACTORS.admin, () =>
        m16Db.query(
          "select public.reinstate_tutor_profile($1, 'Noi bo: gia su da khac phuc va cam ket dung quy dinh', 1, $2::uuid) as res",
          [tutorProfileId, reinstateOpId],
        ),
      );
      assert.equal(reinstateRes.rows[0].res.verification_status, "verified");
      assert.equal(Number(reinstateRes.rows[0].res.suspension_version), 2);
      assert.ok(reinstateRes.rows[0].res.reinstated_at);

      const reinstatedActorProfile = await m16Db.query(
        "select is_tutor from public.profiles where id = $1",
        [ACTORS.tutor],
      );
      assert.equal(reinstatedActorProfile.rows[0].is_tutor, true);

      const publicAfterReinstate = await asRole(m16Db, "anon", null, () =>
        m16Db.query("select profile_id from public.public_tutors where profile_id = $1", [
          tutorProfileId,
        ]),
      );
      assert.equal(publicAfterReinstate.rows.length, 1);

      // Reinstating already-verified profile raises NOT_SUSPENDED
      await expectDenied(
        m16Db,
        "authenticated",
        ACTORS.admin,
        "select public.reinstate_tutor_profile($1, 'Thu go lai', 2, gen_random_uuid())",
        [tutorProfileId],
        /NOT_SUSPENDED/i,
      );

      // Reinstated tutor can have pending revision approved again
      const revApproveAfterReinstate = await asRole(m16Db, "authenticated", ACTORS.admin, () =>
        m16Db.query("select public.approve_tutor_profile_revision($1, 1, gen_random_uuid()) as id", [revisionId]),
      );
      assert.equal(revApproveAfterReinstate.rows[0].id, tutorProfileId);
    } finally {
      await m16Db.close();
    }
  });

  await t.test("10. Migration #17: public-table RLS invariant, ticket_supplements 6-role matrix, column-level Admin-note protection & suspended-tutor payout continuity", async () => {
    // 10a. All 33 public tables MUST exist and have relrowsecurity = true
    const tblCheck = await db.query(`
      select c.relname, c.relrowsecurity
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r'
      order by c.relname
    `);
    assert.equal(tblCheck.rows.length, 33, `Expected 33 public tables, found ${tblCheck.rows.length}`);
    for (const row of tblCheck.rows) {
      assert.equal(row.relrowsecurity, true, `RLS must be enabled on public.${row.relname}`);
    }
    assert.ok(tblCheck.rows.some((r) => r.relname === "ticket_supplements"));
    assert.ok(tblCheck.rows.some((r) => r.relname === "class_chat_preferences"));
    assert.ok(tblCheck.rows.some((r) => r.relname === "class_chat_hidden_messages"));

    // 10b. Column-level SELECT protection (U1) on arbitration_decisions & deposit_refunds + Admin SECURITY DEFINER readers
    await asRole(db, "service_role", null, async () => {
      await db.query(
        "update public.arbitration_decisions set internal_note = 'Ghi chú nội bộ X2', admin_contact_record = 'Đã gọi xác minh 2 bên' where id = $1",
        [state.decisionId],
      );
      await db.query(
        "update public.deposit_refunds set review_reason = 'Hoàn cọc hợp lệ', internal_note = 'Nội bộ kế toán cọc' where id = $1",
        [state.depositRefundId],
      );
    });

    for (const actorId of [ACTORS.learner, ACTORS.tutor, ACTORS.admin]) {
      await expectDenied(
        db,
        "authenticated",
        actorId,
        "select internal_note from public.arbitration_decisions where id = $1",
        [state.decisionId],
        /permission denied/i,
      );
      await expectDenied(
        db,
        "authenticated",
        actorId,
        "select admin_contact_record from public.arbitration_decisions where id = $1",
        [state.decisionId],
        /permission denied/i,
      );
      await expectDenied(
        db,
        "authenticated",
        actorId,
        "select internal_note from public.deposit_refunds where id = $1",
        [state.depositRefundId],
        /permission denied/i,
      );
    }

    // Non-admins DENIED calling Admin note reader RPCs; Admin ALLOWED
    for (const nonAdminId of [ACTORS.learner, ACTORS.tutor, ACTORS.otherLearner]) {
      await expectDenied(
        db,
        "authenticated",
        nonAdminId,
        "select public.get_admin_arbitration_notes($1)",
        [state.ticketId],
        /Admin privileges required/i,
      );
      await expectDenied(
        db,
        "authenticated",
        nonAdminId,
        "select public.get_admin_deposit_refund_notes($1)",
        [state.depositRefundId],
        /Admin privileges required/i,
      );
    }

    const adminArbNotes = await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query("select public.get_admin_arbitration_notes($1) as notes", [state.ticketId]),
    );
    assert.equal(adminArbNotes.rows[0].notes[0].internal_note, "Ghi chú nội bộ X2");
    assert.equal(adminArbNotes.rows[0].notes[0].admin_contact_record, "Đã gọi xác minh 2 bên");

    const adminDrNotes = await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query("select public.get_admin_deposit_refund_notes($1) as notes", [state.depositRefundId]),
    );
    assert.equal(adminDrNotes.rows[0].notes.review_reason, "Hoàn cọc hợp lệ");
    assert.equal(adminDrNotes.rows[0].notes.internal_note, "Nội bộ kế toán cọc");

    // 10c. 27th table public.ticket_supplements 6-role matrix & Dual-Role isolation
    let openTicketId;
    await asRole(db, "service_role", null, async () => {
      await db.query("update public.profiles set is_tutor = true, active_role = 'tutor' where id = $1", [ACTORS.tutor]);
      await db.query("update public.tutor_profiles set verification_status = 'verified' where account_id = $1", [
        ACTORS.tutor,
      ]);
      const tk = await db.query(
        `insert into public.support_tickets (engagement_id, opened_by, category, description, status)
         values ($1, $2, 'general', 'Ticket kiểm tra bổ sung X2', 'awaiting_evidence') returning id`,
        [state.engagementId, ACTORS.learner],
      );
      openTicketId = tk.rows[0].id;
    });

    // Direct INSERT denied for authenticated; must go through supplement_support_ticket RPC
    await expectDenied(
      db,
      "authenticated",
      ACTORS.learner,
      `insert into public.ticket_supplements (ticket_id, author_id, author_role, note)
       values ($1, $2, 'learner', 'Bypass')`,
      [openTicketId, ACTORS.learner],
      /permission denied/i,
    );
    await expectDenied(
      db,
      "authenticated",
      ACTORS.otherLearner,
      "select public.supplement_support_ticket($1, gen_random_uuid(), 'Người lạ bổ sung', array[]::text[])",
      [openTicketId],
      /Participant in active role or Administrator required/i,
    );

    const suppRes = await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query(
        "select public.supplement_support_ticket($1, 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee'::uuid, 'Phụ huynh gửi bổ sung xác nhận lịch', array[]::text[]) as res",
        [openTicketId],
      ),
    );
    assert.equal(suppRes.rows[0].res.ticket_status, "under_review");

    await expectDenied(db, "anon", null, "select * from public.ticket_supplements");
    const otherSupp = await asRole(db, "authenticated", ACTORS.otherLearner, () =>
      db.query("select id from public.ticket_supplements where ticket_id = $1", [openTicketId]),
    );
    assert.equal(otherSupp.rows.length, 0);

    const learnerSupp = await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query("select note, author_role from public.ticket_supplements where ticket_id = $1", [openTicketId]),
    );
    assert.equal(learnerSupp.rows.length, 1);
    assert.equal(learnerSupp.rows[0].author_role, "learner");

    const tutorModeSupp = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("select id from public.ticket_supplements where ticket_id = $1", [openTicketId]),
    );
    assert.equal(tutorModeSupp.rows.length, 1);

    await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("update public.profiles set active_role = 'learner' where id = $1", [ACTORS.tutor]),
    );
    const tutorInLearnerModeSupp = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("select id from public.ticket_supplements where ticket_id = $1", [openTicketId]),
    );
    assert.equal(tutorInLearnerModeSupp.rows.length, 0);

    const adminSupp = await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query("select id from public.ticket_supplements where ticket_id = $1", [openTicketId]),
    );
    assert.equal(adminSupp.rows.length, 1);

    // 10d. X2 suspended-tutor payout-account continuity:
    // UC-09.2 suspended tutor (is_tutor = false, verification_status = 'suspended') CAN upsert, read, and deactivate own payout accounts,
    // while unverified learner (no tutor_profiles row) is DENIED!
    await expectDenied(
      db,
      "authenticated",
      ACTORS.learner,
      "select public.upsert_tutor_payout_account('970436', 'Vietcombank', '0071009998888', 'NGUOI HOC CHUA DUYET')",
      [],
      /Verified tutor account required/i,
    );

    await asRole(db, "service_role", null, async () => {
      await db.query(
        "update public.tutor_profiles set verification_status = 'suspended', suspended_reason = 'Tạm ngưng chờ đối soát hoàn phí' where account_id = $1",
        [ACTORS.suspendedTutor],
      );
    });

    const suspProfileCheck = await db.query(
      "select is_tutor, active_role from public.profiles where id = $1",
      [ACTORS.suspendedTutor],
    );
    assert.equal(suspProfileCheck.rows[0].is_tutor, false);
    assert.equal(suspProfileCheck.rows[0].active_role, "learner");

    const suspUpsert = await asRole(db, "authenticated", ACTORS.suspendedTutor, () =>
      db.query(
        "select public.upsert_tutor_payout_account('970422', 'MB Bank', '888877776666', 'GIA SU TAM NGUNG') as acc",
      ),
    );
    const suspAccId = suspUpsert.rows[0].acc.id;
    assert.equal(suspUpsert.rows[0].acc.account_number_last4, "6666");
    assert.equal(suspUpsert.rows[0].acc.verification_status, "pending");

    const suspReadOwn = await asRole(db, "authenticated", ACTORS.suspendedTutor, () =>
      db.query("select id, verification_status from public.tutor_payout_accounts where account_id = $1 and is_active = true", [
        ACTORS.suspendedTutor,
      ]),
    );
    assert.equal(suspReadOwn.rows.length, 1);

    await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query("select public.review_tutor_payout_account($1::uuid, 'verified', null)", [suspAccId]),
    );

    const suspDeactivate = await asRole(db, "authenticated", ACTORS.suspendedTutor, () =>
      db.query("select public.deactivate_tutor_payout_account($1::uuid) as res", [suspAccId]),
    );
    assert.equal(suspDeactivate.rows[0].res.deactivated, true);
  });

  await t.test("11. Migration #18: user_notifications 6-role isolation, deduplication & mark_user_notifications_read RPC", async () => {
    await expectDenied(db, "anon", null, "select * from public.user_notifications");
    await expectDenied(
      db,
      "authenticated",
      ACTORS.learner,
      `insert into public.user_notifications (recipient_id, target_area, source_event_type, source_event_id, template_key, title, body, action_href)
       values ($1, 'learner', 'manual', gen_random_uuid(), 'ticket_submitted', 'Test', 'Bypass', '/')`,
      [ACTORS.learner],
      /permission denied/i,
    );
    await expectDenied(
      db,
      "authenticated",
      ACTORS.learner,
      "update public.user_notifications set read_at = now() where recipient_id = $1",
      [ACTORS.learner],
      /permission denied/i,
    );
    await expectDenied(
      db,
      "authenticated",
      ACTORS.learner,
      "delete from public.user_notifications where recipient_id = $1",
      [ACTORS.learner],
      /permission denied/i,
    );

    const ev1 = "11111111-1111-4111-8111-111111111111";
    const ev2 = "22222222-2222-4222-8222-222222222222";
    const ev3 = "33333333-3333-4333-8333-333333333333";
    let learnerNotif1Id;

    // External action_href rejected by CHECK (left(action_href, 1) = '/')
    await expectDenied(
      db,
      "service_role",
      null,
      `insert into public.user_notifications (recipient_id, target_area, source_event_type, source_event_id, template_key, title, body, action_href)
       values ($1, 'learner', 'schedule_report_submitted', $2::uuid, 'schedule_report_submitted', 'Bad href', 'Body', 'https://evil.example')`,
      [ACTORS.learner, ev1],
      /check constraint|violates check/i,
    );

    await asRole(db, "service_role", null, async () => {
      const n1 = await db.query(
        `insert into public.user_notifications (recipient_id, target_area, source_event_type, source_event_id, template_key, title, body, action_href)
         values ($1, 'learner', 'schedule_report_submitted', $2::uuid, 'schedule_report_submitted', 'Lịch học mới', 'Gia sư đã báo lịch học.', '/bookings')
         returning id`,
        [ACTORS.learner, ev1],
      );
      learnerNotif1Id = n1.rows[0].id;

      // Duplicate key ignored cleanly via ON CONFLICT DO NOTHING
      const dup = await db.query(
        `insert into public.user_notifications (recipient_id, target_area, source_event_type, source_event_id, template_key, title, body, action_href)
         values ($1, 'learner', 'schedule_report_submitted', $2::uuid, 'schedule_report_submitted', 'Lịch học mới', 'Gia sư đã báo lịch học.', '/bookings')
         on conflict on constraint user_notifications_dedup_unique do nothing
         returning id`,
        [ACTORS.learner, ev1],
      );
      assert.equal(dup.rows.length, 0);

      await db.query(
        `insert into public.user_notifications (recipient_id, target_area, source_event_type, source_event_id, template_key, title, body, action_href)
         values ($1, 'learner', 'selection_expired', $2::uuid, 'selection_expired_cancelled_learner', 'Ứng viên quá hạn', 'Mời mở lại tuyển dụng.', '/bookings')`,
        [ACTORS.learner, ev2],
      );

      await db.query(
        `insert into public.user_notifications (recipient_id, target_area, source_event_type, source_event_id, template_key, title, body, action_href)
         values ($1, 'tutor', 'candidate_selected', $2::uuid, 'candidate_selected', 'Bạn được chọn', 'Quản trị viên đã chọn bạn.', '/applications')`,
        [ACTORS.tutor, ev3],
      );
    });

    const learnerRows = await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query("select id, template_key from public.user_notifications order by created_at asc"),
    );
    assert.equal(learnerRows.rows.length, 2);

    const otherLearnerRows = await asRole(db, "authenticated", ACTORS.otherLearner, () =>
      db.query("select id from public.user_notifications"),
    );
    assert.equal(otherLearnerRows.rows.length, 0);

    const adminRows = await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query("select id from public.user_notifications"),
    );
    assert.equal(adminRows.rows.length, 0);

    // Cross-user mark_user_notifications_read affects 0 rows
    const crossRead = await asRole(db, "authenticated", ACTORS.otherLearner, () =>
      db.query("select public.mark_user_notifications_read($1::uuid) as res", [learnerNotif1Id]),
    );
    assert.equal(Number(crossRead.rows[0].res.updated_count), 0);

    // Owner marks single notification read -> 1 updated, 1 remaining unread
    const singleRead = await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query("select public.mark_user_notifications_read($1::uuid) as res", [learnerNotif1Id]),
    );
    assert.equal(Number(singleRead.rows[0].res.updated_count), 1);
    assert.equal(Number(singleRead.rows[0].res.unread_count), 1);

    // Owner marks remaining notifications read -> 1 updated, 0 remaining unread
    const allRead = await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query("select public.mark_user_notifications_read(null) as res"),
    );
    assert.equal(Number(allRead.rows[0].res.updated_count), 1);
    assert.equal(Number(allRead.rows[0].res.unread_count), 0);
  });

  await t.test("12. Migration #21: preferred_tutor_profile_id X2 guards & immutability", async () => {
    const tutorProfileRes = await db.query(
      "select id from public.tutor_profiles where account_id = $1 limit 1",
      [ACTORS.tutor],
    );
    const verifiedProfileId = tutorProfileRes.rows[0]?.id;
    assert.ok(verifiedProfileId, "Verified tutor profile should exist from prior setup");

    const suspProfileRes = await db.query(
      "select id from public.tutor_profiles where account_id = $1 limit 1",
      [ACTORS.suspendedTutor],
    );
    const suspendedProfileId = suspProfileRes.rows[0]?.id;

    // Learner can nominate a verified public tutor via publish_tuition_request
    const validKey = "77777777-7777-4777-8777-777777777701";
    const created = await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query(
        `select public.publish_tuition_request(
          $1::uuid,
          jsonb_build_object(
            'title', 'Lớp Toán 12 đề xuất gia sư X2',
            'subject', 'Toán',
            'grade', 'grade_12',
            'budget', 250000,
            'price_unit', 'session',
            'schedule_type', 'fixed',
            'sessions_per_week', 1,
            'session_minutes', 90,
            'learning_mode', 'online',
            'preferred_tutor_profile_id', $2::text
          ),
          '[{"day_of_week":"monday","start_time":"18:30","end_time":"20:00"}]'::jsonb,
          ''
        ) as id`,
        [validKey, verifiedProfileId],
      ),
    );
    const preferredReqId = created.rows[0].id;
    const saved = await db.query(
      "select preferred_tutor_profile_id from public.tuition_requests where id = $1",
      [preferredReqId],
    );
    assert.equal(saved.rows[0].preferred_tutor_profile_id, verifiedProfileId);

    // Suspended tutor nomination rejected
    if (suspendedProfileId) {
      await expectDenied(
        db,
        "authenticated",
        ACTORS.learner,
        `select public.publish_tuition_request(
          '77777777-7777-4777-8777-777777777702'::uuid,
          jsonb_build_object(
            'title', 'Lớp đề xuất gia sư tạm ngưng',
            'subject', 'Toán',
            'grade', 'grade_12',
            'budget', 250000,
            'price_unit', 'session',
            'schedule_type', 'fixed',
            'sessions_per_week', 1,
            'session_minutes', 90,
            'learning_mode', 'online',
            'preferred_tutor_profile_id', $1::text
          ),
          '[{"day_of_week":"monday","start_time":"18:30","end_time":"20:00"}]'::jsonb,
          ''
        )`,
        [suspendedProfileId],
        /verified public tutor/i,
      );
    }

    // Authenticated learner cannot mutate preferred_tutor_profile_id after publication
    await expectDenied(
      db,
      "authenticated",
      ACTORS.learner,
      "update public.tuition_requests set preferred_tutor_profile_id = null where id = $1",
      [preferredReqId],
      /permission denied|immutable/i,
    );
  });

  await t.test("13. Migration #22: tutor_code immutability, tutor_avatar_url ownership & public_tutors exposure", async () => {
    const pub = await asRole(db, "anon", null, () =>
      db.query(
        "select tutor_code, tutor_avatar_url, avatar_url from public.public_tutors where account_id = $1",
        [ACTORS.tutor],
      ),
    );
    assert.equal(pub.rows.length, 1);
    assert.match(pub.rows[0].tutor_code, /^\d{6,}$/);

    // Tutor cannot mutate tutor_code
    await expectDenied(
      db,
      "authenticated",
      ACTORS.tutor,
      "update public.tutor_profiles set tutor_code = '000001' where account_id = $1",
      [ACTORS.tutor],
      /permission denied|immutable/i,
    );

    // Neither other learner nor tutor can directly mutate tutor_profiles.tutor_avatar_url (Admin moderation required)
    await expectDenied(
      db,
      "authenticated",
      ACTORS.otherLearner,
      "update public.tutor_profiles set tutor_avatar_url = 'https://evil.example.com/x.jpg' where account_id = $1",
      [ACTORS.tutor],
      /permission denied/i,
    );
    await expectDenied(
      db,
      "authenticated",
      ACTORS.tutor,
      "update public.tutor_profiles set tutor_avatar_url = 'https://evil.example.com/x.jpg' where account_id = $1",
      [ACTORS.tutor],
      /permission denied/i,
    );

    // Verified tutor (in Tutor Mode) submits proposed_tutor_avatar_url via revision (Admin moderation required)
    await db.query("update public.profiles set active_role = 'tutor' where id = $1", [ACTORS.tutor]);
    const cardUrl = "https://cdn.example.com/x2-card-3x4.jpg";
    const revSave = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query(
        `select public.save_tutor_profile_changes(
          '88888888-8888-4888-8888-888888888801'::uuid,
          null,
          jsonb_build_object('revision_kind', 'profile_update', 'proposed_tutor_avatar_url', $1::text),
          '[]'::jsonb
        ) as res`,
        [cardUrl],
      ),
    );
    const pendingPub = await asRole(db, "anon", null, () =>
      db.query(
        "select tutor_avatar_url from public.public_tutors where account_id = $1",
        [ACTORS.tutor],
      ),
    );
    assert.notEqual(pendingPub.rows[0].tutor_avatar_url, cardUrl);

    await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query(
        `select public.approve_tutor_profile_revision($1::uuid, $2::integer, '88888888-8888-4888-8888-888888888802'::uuid)`,
        [revSave.rows[0].res.revision_id, revSave.rows[0].res.review_version],
      ),
    );
    const updatedPub = await asRole(db, "anon", null, () =>
      db.query(
        "select tutor_avatar_url, avatar_url from public.public_tutors where account_id = $1",
        [ACTORS.tutor],
      ),
    );
    assert.equal(updatedPub.rows[0].tutor_avatar_url, cardUrl);
    assert.equal(updatedPub.rows[0].avatar_url, cardUrl);
  });

  await t.test("14. Migration #23: UC-20 participant-only/Admin-deny chat RLS & UC-23 tutor_reviews / public_tutor_reviews RLS", async () => {
    // Admin & non-participants MUST receive 0 rows from class_conversations & class_messages (NFR-11)
    const adminConv = await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query("select id from public.class_conversations"),
    );
    const adminMsg = await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query("select id from public.class_messages"),
    );
    assert.equal(adminConv.rows.length, 0);
    assert.equal(adminMsg.rows.length, 0);

    // Direct INSERT/UPDATE/DELETE into class_conversations, class_messages, tutor_reviews denied for authenticated
    await expectDenied(
      db,
      "authenticated",
      ACTORS.learner,
      "insert into public.class_conversations (engagement_id, learner_id, tutor_id) values (gen_random_uuid(), $1, $2)",
      [ACTORS.learner, ACTORS.tutor],
      /permission denied/i,
    );
    await expectDenied(
      db,
      "authenticated",
      ACTORS.learner,
      "insert into public.tutor_reviews (engagement_id, tutor_profile_id, learner_id, tutor_id, stars, edit_deadline_at) values (gen_random_uuid(), gen_random_uuid(), $1, $2, 5, now())",
      [ACTORS.learner, ACTORS.tutor],
      /permission denied/i,
    );

    // public_tutor_reviews & refreshed 26-column public_tutors readable by anon without PII
    const pubReviews = await asRole(db, "anon", null, () =>
      db.query("select id, tutor_profile_id, reviewer_masked_name, stars, comment, is_edited from public.public_tutor_reviews limit 5"),
    );
    assert.ok(Array.isArray(pubReviews.rows));

    const pubTutor = await asRole(db, "anon", null, () =>
      db.query("select rating_avg, rating_count, is_featured_tutor from public.public_tutors where account_id = $1", [ACTORS.tutor]),
    );
    assert.equal(pubTutor.rows.length, 1);
    assert.equal(pubTutor.rows[0].rating_count, 0);
    assert.equal(pubTutor.rows[0].is_featured_tutor, false);
  });

  await t.test("15. Migration #24: Private direct tutor registration RLS & targeted-only RPC access", async () => {
    const targetedTp = await db.query("select id from public.tutor_profiles where account_id = $1", [ACTORS.tutor]);
    assert.equal(targetedTp.rows.length, 1);

    const directReq = await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query(
        `select public.publish_tuition_request(
          '99999999-9999-4999-8999-999999999901'::uuid,
          jsonb_build_object(
            'title', 'Đăng ký trực tiếp X2 Audit',
            'subject', 'Toán',
            'grade', 'grade_10',
            'budget', 250000,
            'price_unit', 'session',
            'schedule_type', 'fixed',
            'sessions_per_week', 1,
            'session_minutes', 90,
            'learning_mode', 'online',
            'preferred_tutor_profile_id', $1::text
          ),
          '[{"day_of_week":"sunday","start_time":"19:00","end_time":"20:30"}]'::jsonb,
          ''
        ) as id`,
        [targetedTp.rows[0].id],
      ),
    );
    const directId = directReq.rows[0].id;

    // Guests and unrelated users receive 0 rows
    const anonSee = await asRole(db, "anon", null, () =>
      db.query("select id from public.tuition_requests where id = $1", [directId]),
    );
    const otherSee = await asRole(db, "authenticated", ACTORS.otherLearner, () =>
      db.query("select id from public.tuition_requests where id = $1", [directId]),
    );
    assert.equal(anonSee.rows.length, 0);
    assert.equal(otherSee.rows.length, 0);

    // Targeted tutor & owner see the direct request
    const tutorSee = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("select id, is_direct_booking from public.tuition_requests where id = $1", [directId]),
    );
    assert.equal(tutorSee.rows.length, 1);
    assert.equal(tutorSee.rows[0].is_direct_booking, true);

    // Direct expire RPC is service_role-only
    await expectDenied(
      db,
      "authenticated",
      ACTORS.learner,
      "select * from public.expire_direct_tuition_requests()",
      [],
      /permission denied/i,
    );
  });

  await t.test("16. Migration #25: reapply_tuition_application keeps applications_edit strict and gates withdrawn -> pending", async () => {
    await db.query("update public.profiles set active_role = 'tutor' where id = $1", [ACTORS.tutor]);
    const pubReq = await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query(
        `select public.publish_tuition_request(
          '99999999-9999-4999-8999-999999999902'::uuid,
          jsonb_build_object(
            'title', 'Lớp kiểm tra ứng tuyển lại X2',
            'subject', 'Toán',
            'grade', 'grade_10',
            'budget', 200000,
            'price_unit', 'session',
            'schedule_type', 'fixed',
            'sessions_per_week', 1,
            'session_minutes', 90,
            'learning_mode', 'online'
          ),
          '[{"day_of_week":"saturday","start_time":"19:00","end_time":"20:30"}]'::jsonb,
          ''
        ) as id`,
      ),
    );
    const openReqId = pubReq.rows[0].id;

    const appRow = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query(
        `insert into public.class_applications (request_id, tutor_id, proposed_rate, proposed_rate_unit, note)
         values ($1, $2, 200000, 'session', 'Lần đầu X2')
         returning id`,
        [openReqId, ACTORS.tutor],
      ),
    );
    const appId = appRow.rows[0].id;

    await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("select public.withdraw_tuition_application($1::uuid)", [appId]),
    );

    // applications_edit RLS STILL rejects direct UPDATE on withdrawn application (status denied by column GRANT, note blocked by RLS)
    await expectDenied(
      db,
      "authenticated",
      ACTORS.tutor,
      "update public.class_applications set status = 'pending' where id = $1 returning id",
      [appId],
      /permission denied/i,
    );
    const directUpd = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("update public.class_applications set note = 'Bypass withdrawn' where id = $1 returning id", [appId]),
    );
    assert.equal(directUpd.rows.length, 0);

    // Anonymous cannot execute reapply_tuition_application
    await expectDenied(
      db,
      "anon",
      null,
      "select public.reapply_tuition_application($1::uuid, 'Anon hack', null, null)",
      [openReqId],
      /permission denied/i,
    );

    // Verified tutor restores via RPC cleanly
    const reappliedId = await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("select public.reapply_tuition_application($1::uuid, 'Ứng tuyển lại X2', 200000, 'session') as id", [
        openReqId,
      ]),
    );
    assert.equal(reappliedId.rows[0].id, appId);

    const statusCheck = await db.query(
      "select status, note from public.class_applications where id = $1",
      [appId],
    );
    assert.equal(statusCheck.rows[0].status, "pending");
    assert.equal(statusCheck.rows[0].note, "Ứng tuyển lại X2");
  });
});
