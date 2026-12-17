/**
 * PA5 Migration #28 Verification Suite (20261216120000_flexible_tutor_profile_and_multi_experience.sql)
 *
 * Replays all 28 ordered SQL migrations on PGlite and verifies:
 *   1. Single-overload pg_proc invariants for save_tutor_profile_changes and approve_tutor_profile_revision.
 *   2. Idempotent backfill of declared_full_name and 1-item approved_experience_items on pre-existing tutor_profiles.
 *   3. Immediate Step 1 save updating approved_gender, approved_subjects, approved_grade_levels,
 *      approved_bio, approved_teaching_methods, approved_strengths, and 3-milestone experience_items
 *      (dual-written to legacy 4 columns) on public.public_tutors without creating a pending revision.
 *   4. Moderated Step 2 save (moderated_only = true, proposed_declared_full_name, group = 'professional',
 *      institution, academic_details, portrait URL, 'teaching_proof' credential), followed by a newer
 *      immediate Step 1 save, followed by approve_tutor_profile_revision -> moderated columns publish
 *      while preserving the newer immediate subjects, gender, and 3 experience_items intact.
 *   5. Least-privilege grants: direct authenticated UPDATE on declared_full_name / approved_institution /
 *      tutor_avatar_url remains denied, and learner-mode immediate save remains denied.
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
  admin: "00000000-0000-4000-8000-000000000801",
  tutorPre: "00000000-0000-4000-8000-000000000802",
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
    .filter((f) => f.endsWith(".sql") && f <= "20261216120000_flexible_tutor_profile_and_multi_experience.sql")
    .sort();
  assert.equal(allSql.length, 28, `Expected 28 ordered SQL migrations, found ${allSql.length}`);
  assert.equal(allSql[27], "20261216120000_flexible_tutor_profile_and_multi_experience.sql");

  for (const file of allSql.slice(0, 27)) {
    await db.exec(fs.readFileSync(path.join(migrationsDir, file), "utf8"));
  }

  // Seed pre-Migration-28 application + verified profile
  await db.exec(`
    insert into auth.users (id, email, email_confirmed_at) values
      ('${ACTORS.admin}', 'admin28@example.com', now()),
      ('${ACTORS.tutorPre}', 'tutor28@example.com', now());

    insert into public.profiles (id, display_name, avatar_url, active_role, is_tutor, is_admin) values
      ('${ACTORS.admin}', 'Admin 28', '', 'learner', false, true),
      ('${ACTORS.tutorPre}', 'Thúy Hiền', '', 'learner', false, false)
    on conflict (id) do update set
      display_name = excluded.display_name,
      is_admin = excluded.is_admin;
  `);

  const appId = "10000000-0000-4000-8000-000000000001";
  const credPath = `${ACTORS.tutorPre}/cccd.jpg`;
  await db.query(
    `insert into storage.objects (bucket_id, name, owner, metadata)
     values ('tutor-credentials', $1, $2::uuid, '{"size":1024,"mimetype":"image/jpeg"}'::jsonb)`,
    [credPath, ACTORS.tutorPre],
  );

  await db.query(
    `insert into public.tutor_applications (
      id, application_code, account_id, declared_full_name, application_phone, application_email,
      gender, tutor_avatar_url, applicant_group, institution, academic_details,
      proposed_subjects, proposed_grade_levels, teaching_formats, teaching_areas,
      bio, teaching_methods, strengths, has_experience, experience_workplace, experience_period, experience_summary
    ) values (
      $1, 'APP-28-001', $2, 'Nguyễn Thúy Hiền (CCCD gốc)', '0348167447', 'tutor28@example.com',
      'female', 'https://cdn.example.com/p28-v1.jpg', 'student', 'ĐH KHTN', 'Sinh viên CNTT',
      array['Toán'], array['grade_6'], array['online'], array[]::text[],
      'Giới thiệu tối thiểu mười ký tự.', 'Phương pháp giảng dạy cô đọng.', '',
      true, 'Gia sư tự do', '06/2024 – nay', 'Dạy Toán lớp 6'
    )`,
    [appId, ACTORS.tutorPre],
  );
  await db.query(
    `insert into public.tutor_credentials (
      account_id, application_id, category, file_name, mime_type, file_size_bytes, storage_path
    ) values ($1, $2, 'cccd_front', 'cccd.jpg', 'image/jpeg', 1024, $3)`,
    [ACTORS.tutorPre, appId, credPath],
  );

  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query("select public.approve_tutor_application($1::uuid, 2, null)", [appId]),
  );

  // Apply Migration #28
  await db.exec(fs.readFileSync(path.join(migrationsDir, allSql[27]), "utf8"));
  return db;
}

test("Migration #28: backfill, immediate Step 1 multi-experience dual-write & non-clobbering moderated revisions", async () => {
  const db = await bootWithPreMigrationSeed();
  try {
    // 1. Single-overload invariants
    for (const fnName of ["save_tutor_profile_changes", "approve_tutor_profile_revision"]) {
      const cnt = await db.query(
        `select count(*)::int as c from pg_proc p join pg_namespace n on n.oid = p.pronamespace
         where n.nspname = 'public' and p.proname = $1`,
        [fnName],
      );
      assert.equal(cnt.rows[0].c, 1, `${fnName} must have exactly 1 overload`);
    }

    // 2. Verify backfill on pre-existing tutor_profiles
    const backfilled = await db.query(
      "select id, declared_full_name, approved_experience_items from public.tutor_profiles where account_id = $1",
      [ACTORS.tutorPre],
    );
    assert.equal(backfilled.rows[0].declared_full_name, "Nguyễn Thúy Hiền (CCCD gốc)");
    assert.deepEqual(backfilled.rows[0].approved_experience_items, [
      { workplace: "Gia sư tự do", period: "06/2024 – nay", summary: "Dạy Toán lớp 6" },
    ]);

    // Learner mode cannot execute immediate update (RLS USING filters out rows -> 0 updated)
    const learnerModeUpd = await asRole(db, "authenticated", ACTORS.tutorPre, () =>
      db.query("update public.tutor_profiles set is_public = false where account_id = $1 returning id", [
        ACTORS.tutorPre,
      ]),
    );
    assert.equal(learnerModeUpd.rows.length, 0);

    // Switch to tutor mode
    await db.query("update public.profiles set active_role = 'tutor' where id = $1", [ACTORS.tutorPre]);

    // 3. Least-privilege: direct authenticated UPDATE on all moderated and immediate approved_* columns is rejected
    for (const colSql of [
      "update public.tutor_profiles set declared_full_name = 'Hack Name' where account_id = $1",
      "update public.tutor_profiles set approved_institution = 'Hack Inst' where account_id = $1",
      "update public.tutor_profiles set tutor_avatar_url = 'https://evil.test/x.jpg' where account_id = $1",
      "update public.tutor_profiles set approved_subjects = '{}'::text[] where account_id = $1",
      "update public.tutor_profiles set approved_bio = '' where account_id = $1",
      "update public.tutor_profiles set approved_experience_items = '[123]'::jsonb where account_id = $1",
    ]) {
      await assert.rejects(
        asRole(db, "authenticated", ACTORS.tutorPre, () => db.query(colSql, [ACTORS.tutorPre])),
        /permission denied/i,
      );
    }

    // Learner mode cannot invoke save_tutor_profile_changes RPC
    await db.query("update public.profiles set active_role = 'learner' where id = $1", [ACTORS.tutorPre]);
    await assert.rejects(
      asRole(db, "authenticated", ACTORS.tutorPre, () =>
        db.query(
          `select public.save_tutor_profile_changes($1::uuid, '{"is_public":false}'::jsonb, null, '[]'::jsonb)`,
          ["28000000-0000-4000-8000-000000000090"],
        ),
      ),
      /Tutor mode required/i,
    );
    await db.query("update public.profiles set active_role = 'tutor' where id = $1", [ACTORS.tutorPre]);

    // Malformed experience_items payloads and extra/override keys fail closed or get normalized
    for (const badPayload of [
      { experience_items: "invalid" },
      { has_experience: true, experience_items: [123] },
      { has_experience: true, experience_items: [{ workplace: "   ", period: "2024" }] },
      { has_experience: true, experience_items: [{ workplace: "A", period: "2024", summary: "x".repeat(501) }] },
    ]) {
      await assert.rejects(
        asRole(db, "authenticated", ACTORS.tutorPre, () =>
          db.query(
            `select public.save_tutor_profile_changes($1::uuid, $2::jsonb, null, '[]'::jsonb)`,
            ["28000000-0000-4000-8000-000000000091", JSON.stringify(badPayload)],
          ),
        ),
        /VALIDATION_ERROR/i,
      );
    }

    // Extra keys and client experience_workplace override are ignored; item #1 empty summary starts item #2 with "• "
    await asRole(db, "authenticated", ACTORS.tutorPre, () =>
      db.query(
        `select public.save_tutor_profile_changes($1::uuid, $2::jsonb, null, '[]'::jsonb)`,
        [
          "28000000-0000-4000-8000-000000000092",
          JSON.stringify({
            has_experience: true,
            experience_workplace: "Desynced",
            experience_items: [
              { workplace: "Mốc 1", period: "2023", summary: "", extra: "junk" },
              { workplace: "Mốc 2", period: "2024", summary: "Kèm 1-1" },
            ],
          }),
        ],
      ),
    );
    const normExpCheck = await db.query(
      `select approved_experience_workplace, approved_experience_summary, approved_experience_items
       from public.tutor_profiles where account_id = $1`,
      [ACTORS.tutorPre],
    );
    assert.equal(normExpCheck.rows[0].approved_experience_workplace, "Mốc 1");
    assert.equal(normExpCheck.rows[0].approved_experience_summary, "• Mốc 2 (2024): Kèm 1-1");
    assert.deepEqual(normExpCheck.rows[0].approved_experience_items, [
      { workplace: "Mốc 1", period: "2023", summary: "" },
      { workplace: "Mốc 2", period: "2024", summary: "Kèm 1-1" },
    ]);

    // 4. Step 1 Immediate Save (no pending revision created):
    // updates gender (cleared -> null), subjects, grade_levels, bio, methods, strengths, and 3 experience_items
    const expItems = [
      { workplace: "Gia sư tự do Quận 5", period: "06/2024 – nay", summary: "Kèm Toán lớp 6-7" },
      { workplace: "CLB Học thuật ĐH KHTN", period: "09/2024 – 05/2025", summary: "Ôn luyện nhóm" },
      { workplace: "Trung tâm A+", period: "01/2026 – nay", summary: "Luyện thi vào 10" },
    ];
    const step1Res = await asRole(db, "authenticated", ACTORS.tutorPre, () =>
      db.query(
        `select public.save_tutor_profile_changes($1::uuid, $2::jsonb, null, '[]'::jsonb) as res`,
        [
          "28000000-0000-4000-8000-000000000001",
          JSON.stringify({
            is_public: true,
            teaching_formats: ["online", "in_person"],
            teaching_areas: ["Quận 1", "Quận 12", "Tân Phú"],
            draft_teaching_areas: ["Quận 1", "Quận 12", "Tân Phú"],
            gender: "",
            subjects: ["Toán", "Tiếng Anh", "Python"],
            grade_levels: ["grade_6", "grade_9"],
            bio: "Sinh viên CNTT có kinh nghiệm dạy kèm 1-1 dễ hiểu.",
            teaching_methods: "Bám sát sườn kiến thức cơ bản trước khi nâng cao.",
            strengths: "Kiên nhẫn, theo sát tiến độ từng buổi.",
            has_experience: true,
            experience_items: expItems,
          }),
        ],
      ),
    );
    assert.equal(step1Res.rows[0].res.immediate_applied, true);
    assert.equal(step1Res.rows[0].res.revision_id, null);

    // Public view immediately exposes new teaching fields + legacy dual-written 4 experience columns
    const pubAfterStep1 = await asRole(db, "anon", null, () =>
      db.query(
        `select approved_gender, approved_subjects, approved_grade_levels, teaching_areas,
                approved_bio, approved_teaching_methods, approved_strengths,
                approved_has_experience, approved_experience_workplace,
                approved_experience_period, approved_experience_summary
         from public.public_tutors where account_id = $1`,
        [ACTORS.tutorPre],
      ),
    );
    assert.equal(pubAfterStep1.rows[0].approved_gender, null);
    assert.deepEqual(pubAfterStep1.rows[0].approved_subjects, ["Toán", "Tiếng Anh", "Python"]);
    assert.deepEqual(pubAfterStep1.rows[0].teaching_areas, ["Quận 1", "Quận 12", "Tân Phú"]);
    assert.equal(pubAfterStep1.rows[0].approved_has_experience, true);
    assert.equal(pubAfterStep1.rows[0].approved_experience_workplace, "Gia sư tự do Quận 5");
    assert.equal(pubAfterStep1.rows[0].approved_experience_period, "06/2024 – nay");
    assert.match(pubAfterStep1.rows[0].approved_experience_summary, /CLB Học thuật ĐH KHTN/);
    assert.match(pubAfterStep1.rows[0].approved_experience_summary, /Trung tâm A\+/);

    // 5. Moderated Step 2 Save (even if client forges moderated_only: false, SQL enforces true!)
    const teachProofPath = `${ACTORS.tutorPre}/teaching_proof_28.pdf`;
    await db.query(
      `insert into storage.objects (bucket_id, name, owner, metadata)
       values ('tutor-credentials', $1, $2::uuid, '{"size":2048,"mimetype":"application/pdf"}'::jsonb)`,
      [teachProofPath, ACTORS.tutorPre],
    );
    const step2Res = await asRole(db, "authenticated", ACTORS.tutorPre, () =>
      db.query(
        `select public.save_tutor_profile_changes($1::uuid, null, $2::jsonb, $3::jsonb) as res`,
        [
          "28000000-0000-4000-8000-000000000002",
          JSON.stringify({
            revision_kind: "combined",
            moderated_only: false,
            proposed_declared_full_name: "Nguyễn Thúy Hiền (Đã đổi CCCD)",
            proposed_applicant_group: "professional",
            proposed_institution: "ĐH KHTN - ĐHQG TP.HCM",
            proposed_academic_details: "Cử nhân CNTT + Chứng chỉ Nghiệp vụ sư phạm",
            proposed_tutor_avatar_url: "https://cdn.example.com/p28-v2.jpg",
          }),
          JSON.stringify([
            {
              category: "teaching_proof",
              target_subjects: [],
              file_name: "teaching_proof_28.pdf",
              mime_type: "application/pdf",
              file_size_bytes: 2048,
              storage_bucket: "tutor-credentials",
              storage_path: teachProofPath,
            },
          ]),
        ],
      ),
    );
    const revId = step2Res.rows[0].res.revision_id;
    const revVer = step2Res.rows[0].res.review_version;
    assert.ok(revId);
    const revFlag = await db.query("select moderated_only from public.tutor_profile_revisions where id = $1", [revId]);
    assert.equal(revFlag.rows[0].moderated_only, true);

    // 6. While Step 2 revision is pending, tutor performs another immediate Step 1 change!
    await asRole(db, "authenticated", ACTORS.tutorPre, () =>
      db.query(
        `select public.save_tutor_profile_changes($1::uuid, $2::jsonb, null, '[]'::jsonb)`,
        [
          "28000000-0000-4000-8000-000000000003",
          JSON.stringify({
            gender: "female",
            subjects: ["Toán", "IELTS"],
          }),
        ],
      ),
    );

    // 7. Admin approves moderated Step 2 revision -> moderated columns publish, newer Step 1 fields survive!
    await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query(
        `select public.approve_tutor_profile_revision($1::uuid, $2::integer, '28000000-0000-4000-8000-000000000099'::uuid)`,
        [revId, revVer],
      ),
    );

    const afterApproveProfile = await db.query(
      `select declared_full_name, tutor_avatar_url, approved_applicant_group,
              approved_institution, approved_academic_details,
              approved_gender, approved_subjects, approved_experience_items
       from public.tutor_profiles where account_id = $1`,
      [ACTORS.tutorPre],
    );
    const row = afterApproveProfile.rows[0];
    assert.equal(row.declared_full_name, "Nguyễn Thúy Hiền (Đã đổi CCCD)");
    assert.equal(row.tutor_avatar_url, "https://cdn.example.com/p28-v2.jpg");
    assert.equal(row.approved_applicant_group, "professional");
    assert.equal(row.approved_institution, "ĐH KHTN - ĐHQG TP.HCM");
    assert.equal(row.approved_academic_details, "Cử nhân CNTT + Chứng chỉ Nghiệp vụ sư phạm");
    // Newer Step 1 immediate edits MUST remain intact!
    assert.equal(row.approved_gender, "female");
    assert.deepEqual(row.approved_subjects, ["Toán", "IELTS"]);
    assert.equal(row.approved_experience_items.length, 3);

    // 8. Legacy student backfill with empty workplace/period and 1800-char summary + re-application with has_experience = false
    const studentId = "00000000-0000-4000-8000-000000000803";
    const studentAppId = "10000000-0000-4000-8000-000000000002";
    const studentCredPath = `${studentId}/cccd.jpg`;
    await db.exec(`
      insert into auth.users (id, email, email_confirmed_at) values ('${studentId}', 'stu28@example.com', now());
      insert into public.profiles (id, display_name, avatar_url, active_role, is_tutor, is_admin)
      values ('${studentId}', 'SV Kinh Nghiem', '', 'learner', false, false)
      on conflict (id) do update set
        display_name = excluded.display_name;
    `);
    await db.query(
      `insert into storage.objects (bucket_id, name, owner, metadata)
       values ('tutor-credentials', $1, $2::uuid, '{"size":1024,"mimetype":"image/jpeg"}'::jsonb)`,
      [studentCredPath, studentId],
    );
    const longSummary = "Kinh nghiệm dạy kèm sinh viên ".repeat(65).trim();
    assert.ok(longSummary.length > 500);
    await db.query(
      `insert into public.tutor_applications (
        id, application_code, account_id, declared_full_name, application_phone, application_email,
        applicant_group, institution, academic_details, proposed_subjects, proposed_grade_levels,
        teaching_formats, teaching_areas, bio, teaching_methods, strengths,
        has_experience, experience_workplace, experience_period, experience_summary
      ) values (
        $1, 'APP-28-STU', $2, 'SV Đặng Văn B', '0901112222', 'stu28@example.com',
        'student', 'ĐH KHTN', 'Sinh viên năm 3', array['Toán'], array['grade_8'],
        array['online'], array[]::text[], 'Giới thiệu sinh viên tối thiểu 10 ký tự.',
        'Phương pháp truyền đạt dễ hiểu cho học sinh.', '', true, null, null, $3
      )`,
      [studentAppId, studentId, longSummary],
    );
    await db.query(
      `insert into public.tutor_credentials (
        account_id, application_id, category, file_name, mime_type, file_size_bytes, storage_path
      ) values ($1, $2, 'cccd_front', 'cccd.jpg', 'image/jpeg', 1024, $3)`,
      [studentId, studentAppId, studentCredPath],
    );
    await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query("select public.approve_tutor_application($1::uuid, 2, null)", [studentAppId]),
    );
    const stuProf = await db.query(
      "select approved_experience_items from public.tutor_profiles where account_id = $1",
      [studentId],
    );
    assert.equal(stuProf.rows[0].approved_experience_items.length, 1);
    assert.equal(stuProf.rows[0].approved_experience_items[0].workplace, "Kinh nghiệm giảng dạy");
    assert.equal(stuProf.rows[0].approved_experience_items[0].period, "Đã kê khai");
    assert.equal(stuProf.rows[0].approved_experience_items[0].summary.length, 500);

    // Re-application with has_experience = false clears approved_experience_items on approval
    const studentReAppId = "10000000-0000-4000-8000-000000000003";
    const studentCred2Path = `${studentId}/cccd2.jpg`;
    await db.query(
      `insert into storage.objects (bucket_id, name, owner, metadata)
       values ('tutor-credentials', $1, $2::uuid, '{"size":1024,"mimetype":"image/jpeg"}'::jsonb)`,
      [studentCred2Path, studentId],
    );
    await db.query(
      `insert into public.tutor_applications (
        id, application_code, account_id, declared_full_name, application_phone, application_email,
        applicant_group, institution, academic_details, proposed_subjects, proposed_grade_levels,
        teaching_formats, teaching_areas, bio, teaching_methods, strengths, has_experience
      ) values (
        $1, 'APP-28-STU-2', $2, 'SV Đặng Văn B', '0901112222', 'stu28@example.com',
        'student', 'ĐH KHTN', 'Sinh viên năm 4', array['Toán'], array['grade_9'],
        array['online'], array[]::text[], 'Giới thiệu sinh viên tối thiểu 10 ký tự.',
        'Phương pháp truyền đạt dễ hiểu cho học sinh.', '', false
      )`,
      [studentReAppId, studentId],
    );
    await db.query(
      `insert into public.tutor_credentials (
        account_id, application_id, category, file_name, mime_type, file_size_bytes, storage_path
      ) values ($1, $2, 'cccd_front', 'cccd2.jpg', 'image/jpeg', 1024, $3)`,
      [studentId, studentReAppId, studentCred2Path],
    );
    await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query("select public.approve_tutor_application($1::uuid, 2, null)", [studentReAppId]),
    );
    const stuAfterNoExp = await db.query(
      "select approved_has_experience, approved_experience_items from public.tutor_profiles where account_id = $1",
      [studentId],
    );
    assert.equal(stuAfterNoExp.rows[0].approved_has_experience, false);
    assert.deepEqual(stuAfterNoExp.rows[0].approved_experience_items, []);

    // 9. 3-Valued Logic Check: is_valid_tutor_experience_items rejects missing-key objects & Step C repairs them idempotently
    for (const [invalidJson, expected] of [
      ["[{}]", false],
      ['[{"workplace":"A"}]', false],
      ['[{"period":"2024"}]', false],
      ['[{"summary":"only summary"}]', false],
      ["[]", true],
      ['[{"workplace":"Trung tâm A","period":"2024","summary":"Toán"}]', true],
    ]) {
      const valRes = await db.query("select public.is_valid_tutor_experience_items($1::jsonb) as valid", [invalidJson]);
      assert.equal(valRes.rows[0].valid, expected, `is_valid_tutor_experience_items(${invalidJson})`);
    }

    await assert.rejects(
      db.query("update public.tutor_profiles set approved_experience_items = '[{}]'::jsonb where account_id = $1", [
        ACTORS.tutorPre,
      ]),
      /tutor_profiles_experience_items_array_check/i,
    );

    // Simulate corrupted pre-existing row & re-apply Migration #28 -> Step C self-heals to valid JSON
    await db.exec(`
      alter table public.tutor_profiles drop constraint if exists tutor_profiles_experience_items_array_check;
      update public.tutor_profiles
      set approved_has_experience = true,
          approved_experience_workplace = 'Gia sư phục hồi',
          approved_experience_period = '2025',
          approved_experience_items = '[{}]'::jsonb
      where account_id = '${ACTORS.tutorPre}';
    `);
    await db.exec(fs.readFileSync(path.join(migrationsDir, "20261216120000_flexible_tutor_profile_and_multi_experience.sql"), "utf8"));
    const repaired = await db.query(
      "select approved_experience_items from public.tutor_profiles where account_id = $1",
      [ACTORS.tutorPre],
    );
    assert.deepEqual(repaired.rows[0].approved_experience_items, [
      { workplace: "Gia sư phục hồi", period: "2025", summary: "" },
    ]);

    // 10. Direct RPC p_revision JSON null fields preserve existing/pending values cleanly
    await db.query("update public.profiles set active_role = 'tutor' where id = $1", [ACTORS.tutorPre]);
    await asRole(db, "authenticated", ACTORS.tutorPre, () =>
      db.query(
        `select public.save_tutor_profile_changes($1::uuid, null, $2::jsonb, '[]'::jsonb)`,
        [
          "28000000-0000-4000-8000-000000000095",
          JSON.stringify({
            revision_kind: "profile_update",
            proposed_institution: "ĐH Sư phạm TP.HCM",
            proposed_declared_full_name: null,
          }),
        ],
      ),
    );
    const revAfterNull = await db.query(
      `select proposed_declared_full_name, proposed_institution from public.tutor_profile_revisions
       where account_id = $1 and status = 'pending' limit 1`,
      [ACTORS.tutorPre],
    );
    assert.equal(revAfterNull.rows[0].proposed_institution, "ĐH Sư phạm TP.HCM");
    assert.ok(revAfterNull.rows[0].proposed_declared_full_name.length >= 2);
  } finally {
    await db.close();
  }
});
