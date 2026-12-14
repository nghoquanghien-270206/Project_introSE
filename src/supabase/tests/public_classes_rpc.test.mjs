import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(__dirname, "../migrations");
const require = createRequire(import.meta.url);
const { PGlite } = require("@electric-sql/pglite");

const ALL_MIGRATIONS = fs
  .readdirSync(migrationsDir)
  .filter((f) => f.endsWith(".sql"))
  .sort();

const LEARNER = "00000000-0000-4000-8000-000000000201";
const TARGETED_TUTOR = "00000000-0000-4000-8000-000000000202";
const OTHER_TUTOR = "00000000-0000-4000-8000-000000000203";
const ADMIN = "00000000-0000-4000-8000-000000000204";
const UNVERIFIED_USER = "00000000-0000-4000-8000-000000000205";

async function asRole(db, role, userId, fn) {
  await db.exec("begin");
  try {
    if (userId) {
      await db.query("select set_config('request.jwt.claim.sub', $1, true)", [userId]);
    } else {
      await db.query("select set_config('request.jwt.claim.sub', '', true)");
    }
    await db.exec(`set local role ${role}`);
    const out = await fn();
    await db.exec("commit");
    return out;
  } catch (err) {
    await db.exec("rollback");
    throw err;
  }
}

async function bootstrapDatabase() {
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

  for (const file of ALL_MIGRATIONS) {
    await db.exec(fs.readFileSync(path.join(migrationsDir, file), "utf8"));
  }

  await db.query(
    `insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
      ($1, 'learner@test.local', now(), '{"full_name":"Learner"}'),
      ($2, 'targeted@test.local', now(), '{"full_name":"Targeted Tutor"}'),
      ($3, 'other@test.local', now(), '{"full_name":"Other Tutor"}'),
      ($4, 'admin@test.local', now(), '{"full_name":"Admin"}'),
      ($5, 'unverified@test.local', now(), '{"full_name":"Unverified"}')`,
    [LEARNER, TARGETED_TUTOR, OTHER_TUTOR, ADMIN, UNVERIFIED_USER],
  );
  await db.query("update public.profiles set is_tutor = true, active_role = 'tutor' where id in ($1, $2)", [
    TARGETED_TUTOR,
    OTHER_TUTOR,
  ]);
  await db.query("update public.profiles set is_admin = true where id = $1", [ADMIN]);

  const tp1 = await db.query(
    `insert into public.tutor_profiles (
      account_id, verification_status, is_public, teaching_formats, teaching_areas,
      approved_applicant_group, approved_institution, approved_academic_details,
      approved_bio, approved_teaching_methods
    ) values (
      $1, 'verified', true, array['online'], '{}',
      'professional', 'DHSP', 'Cu nhan Toan', 'Nhiet tinh', 'Co ban'
    ) returning id`,
    [TARGETED_TUTOR],
  );
  const tp2 = await db.query(
    `insert into public.tutor_profiles (
      account_id, verification_status, is_public, teaching_formats, teaching_areas,
      approved_applicant_group, approved_institution, approved_academic_details,
      approved_bio, approved_teaching_methods
    ) values (
      $1, 'verified', true, array['online'], '{}',
      'student', 'BKU', 'Sinh vien', 'Kien nhan', 'Thuc hanh'
    ) returning id`,
    [OTHER_TUTOR],
  );

  return {
    db,
    targetedProfileId: tp1.rows[0].id,
    otherProfileId: tp2.rows[0].id,
  };
}

async function seedRequest(
  db,
  {
    id,
    userId = LEARNER,
    title,
    subject = "Toán",
    additionalSubjects = [],
    grade = "grade_9",
    budget = 200000,
    priceUnit = "session",
    learningMode = "online",
    status = "available",
    scheduleType = "fixed",
    sessionsPerWeek = 1,
    sessionMinutes = 90,
    publicStreet = "",
    district = "",
    publicArea = "",
    fullAddress = "",
    needsSpecReview = false,
    recruitmentPausedAt = null,
    preferredTutorProfileId = null,
    isDirectBooking = false,
    directBookingExpiresAt = null,
    createdAt = "2026-12-10T10:00:00Z",
    slots = [{ day_of_week: "monday", start_time: "18:00", end_time: "19:30" }],
  },
) {
  await db.exec("begin");
  await db.query(
    `insert into public.tuition_requests (
      id, user_id, title, subject, additional_subjects, grade, budget, price_unit,
      learning_mode, status, schedule_type, sessions_per_week, session_minutes,
      public_street, district, public_area, needs_spec_review, recruitment_paused_at,
      preferred_tutor_profile_id, is_direct_booking, direct_booking_expires_at, created_at
    ) values (
      $1, $2, $3, $4, $5, $6, $7, $8,
      $9, $10, $11, $12, $13,
      $14, $15, $16, $17, $18,
      $19, $20, $21, $22
    )`,
    [
      id,
      userId,
      title,
      subject,
      additionalSubjects,
      grade,
      budget,
      priceUnit,
      learningMode,
      status,
      scheduleType,
      sessionsPerWeek,
      sessionMinutes,
      publicStreet,
      district,
      publicArea,
      needsSpecReview,
      recruitmentPausedAt,
      preferredTutorProfileId,
      isDirectBooking,
      directBookingExpiresAt,
      createdAt,
    ],
  );
  await db.query(
    `insert into public.tuition_request_private_details (request_id, full_address) values ($1, $2)`,
    [id, fullAddress],
  );
  for (const s of slots) {
    await db.query(
      `insert into public.availability_slots (request_id, day_of_week, start_time, end_time)
       values ($1, $2, $3::time, $4::time)`,
      [id, s.day_of_week, s.start_time, s.end_time],
    );
  }
  await db.exec("commit");
}

async function callListRpc(db, role, userId, args = {}) {
  const res = await asRole(db, role, userId, () =>
    db.query(
      `select public.list_public_classes(
        p_subject => $1::text,
        p_grade => $2::text,
        p_area => $3::text,
        p_schedule_type => $4::text,
        p_min_budget_vnd => $5::numeric,
        p_max_budget_vnd => $6::numeric,
        p_price_unit => $7::text,
        p_page => $8::integer,
        p_page_size => $9::integer
      ) as payload`,
      [
        args.subject ?? null,
        args.grade ?? null,
        args.area ?? null,
        args.schedule_type ?? null,
        args.min_budget_vnd ?? null,
        args.max_budget_vnd ?? null,
        args.price_unit ?? null,
        args.page ?? 1,
        args.page_size ?? 12,
      ],
    ),
  );
  return res.rows[0].payload;
}

test("Migration 34: list_public_classes enforces SECURITY INVOKER RLS, direct invitations, literal filters, stable pagination & slot batching", async (t) => {
  const { db, targetedProfileId } = await bootstrapDatabase();
  t.after(() => db.close());

  // Verify SECURITY INVOKER metadata and execution grants
  const fnMeta = await db.query(
    `select prosecdef,
            has_function_privilege('anon', oid, 'EXECUTE') as anon_exec,
            has_function_privilege('authenticated', oid, 'EXECUTE') as auth_exec,
            has_function_privilege('service_role', oid, 'EXECUTE') as svc_exec,
            has_function_privilege('public', oid, 'EXECUTE') as pub_exec
     from pg_proc
     where proname = 'list_public_classes'
       and pronamespace = 'public'::regnamespace`,
  );
  assert.equal(fnMeta.rows.length, 1);
  assert.equal(fnMeta.rows[0].prosecdef, false);
  assert.equal(fnMeta.rows[0].anon_exec, true);
  assert.equal(fnMeta.rows[0].auth_exec, true);
  assert.equal(fnMeta.rows[0].svc_exec, true);
  assert.equal(fnMeta.rows[0].pub_exec, false);

  const ID_PUB_1 = "10000000-0000-4000-8000-000000000001";
  const ID_PUB_2_TIE_LOW = "10000000-0000-4000-8000-000000000002";
  const ID_PUB_3_TIE_HIGH = "10000000-0000-4000-8000-000000000009";
  const ID_PUB_4_LITERAL = "10000000-0000-4000-8000-000000000004";
  const ID_PUB_5_HOUR = "10000000-0000-4000-8000-000000000005";
  const ID_PAUSED = "10000000-0000-4000-8000-000000000010";
  const ID_REVIEW = "10000000-0000-4000-8000-000000000011";
  const ID_INTRIAL = "10000000-0000-4000-8000-000000000012";
  const ID_DIRECT_ACTIVE = "20000000-0000-4000-8000-000000000001";
  const ID_DIRECT_EXPIRED = "20000000-0000-4000-8000-000000000002";

  await seedRequest(db, {
    id: ID_PUB_1,
    title: "Lop Toan Thu Duc moi nhat",
    subject: "Toán học",
    additionalSubjects: ["Vật lý"],
    grade: "grade_9",
    budget: 250000,
    learningMode: "in_person",
    publicStreet: "Vo Van Ngan",
    district: "Thành phố Thủ Đức",
    publicArea: "TP. Hồ Chí Minh",
    fullAddress: "12 Vo Van Ngan",
    sessionsPerWeek: 2,
    createdAt: "2026-12-13T12:00:00Z",
    slots: [
      { day_of_week: "thursday", start_time: "18:00", end_time: "19:30" },
      { day_of_week: "monday", start_time: "09:00", end_time: "10:30" },
    ],
  });

  // Two rows with identical createdAt to verify deterministic id DESC tie-breaking
  await seedRequest(db, {
    id: ID_PUB_2_TIE_LOW,
    title: "Lop Van C_1 tie low",
    subject: "Ngữ văn",
    grade: "grade_10",
    budget: 200000,
    learningMode: "in_person",
    publicStreet: "Duong C_1",
    district: "Quận 5",
    publicArea: "TP. Hồ Chí Minh",
    fullAddress: "10 Duong C_1",
    createdAt: "2026-12-12T10:00:00Z",
  });
  await seedRequest(db, {
    id: ID_PUB_3_TIE_HIGH,
    title: "Lop Van C91 tie high",
    subject: "Ngữ văn",
    grade: "grade_10",
    budget: 200000,
    learningMode: "in_person",
    publicStreet: "Duong C91",
    district: "Quận 5",
    publicArea: "TP. Hồ Chí Minh",
    fullAddress: "10 Duong C91",
    createdAt: "2026-12-12T10:00:00Z",
  });

  await seedRequest(db, {
    id: ID_PUB_4_LITERAL,
    title: "Lop 100% literal test",
    subject: "Toán 100%",
    grade: "grade_8",
    budget: 180000,
    learningMode: "online",
    createdAt: "2026-12-11T10:00:00Z",
  });

  await seedRequest(db, {
    id: ID_PUB_5_HOUR,
    title: "Lop legacy hour",
    subject: "Toán 1000",
    grade: "grade_8",
    budget: 180000,
    priceUnit: "hour",
    learningMode: "online",
    scheduleType: "flexible",
    createdAt: "2026-12-10T10:00:00Z",
  });

  // Excluded public rows (paused, needs_spec_review, in_trial)
  await seedRequest(db, {
    id: ID_PAUSED,
    title: "Lop dang tam dung",
    recruitmentPausedAt: "2026-12-13T00:00:00Z",
    createdAt: "2026-12-14T00:00:00Z",
  });
  await seedRequest(db, {
    id: ID_REVIEW,
    title: "Lop cho duyet noi dung",
    needsSpecReview: true,
    createdAt: "2026-12-14T00:00:00Z",
  });
  await seedRequest(db, {
    id: ID_INTRIAL,
    title: "Lop dang hoc thu",
    status: "in_trial",
    createdAt: "2026-12-14T00:00:00Z",
  });

  // Direct bookings (older createdAt than all public rows, one active, one expired)
  await seedRequest(db, {
    id: ID_DIRECT_ACTIVE,
    title: "Moi day truc tiep Toan 9",
    subject: "Toán",
    grade: "grade_9",
    budget: 350000,
    preferredTutorProfileId: targetedProfileId,
    isDirectBooking: true,
    directBookingExpiresAt: "2099-01-01T00:00:00Z",
    createdAt: "2026-12-01T00:00:00Z",
  });
  await seedRequest(db, {
    id: ID_DIRECT_EXPIRED,
    title: "Moi day truc tiep da het han",
    subject: "Toán",
    grade: "grade_9",
    budget: 350000,
    preferredTutorProfileId: targetedProfileId,
    isDirectBooking: true,
    directBookingExpiresAt: "2020-01-01T00:00:00Z",
    createdAt: "2026-12-01T00:00:00Z",
  });

  await t.test("Direct booking visibility, pinning, expiration & role isolation under SECURITY INVOKER", async () => {
    const expectedPublicOrder = [
      ID_PUB_1,
      ID_PUB_3_TIE_HIGH,
      ID_PUB_2_TIE_LOW,
      ID_PUB_4_LITERAL,
      ID_PUB_5_HOUR,
    ];

    for (const [label, role, uid] of [
      ["anon", "anon", null],
      ["other tutor", "authenticated", OTHER_TUTOR],
      ["owner learner", "authenticated", LEARNER],
      ["admin", "authenticated", ADMIN],
      ["unverified user", "authenticated", UNVERIFIED_USER],
    ]) {
      const res = await callListRpc(db, role, uid, { page: 1, page_size: 12 });
      assert.equal(res.total, 5, `${label} should see 5 public classes`);
      assert.deepEqual(
        res.items.map((i) => i.id),
        expectedPublicOrder,
        `${label} ordering mismatch`,
      );
      assert.ok(res.items.every((i) => i.is_targeted_for_viewer === false));
    }

    // Targeted verified tutor sees non-expired direct booking pinned first; expired direct booking excluded
    const targetedRes = await callListRpc(db, "authenticated", TARGETED_TUTOR, { page: 1, page_size: 12 });
    assert.equal(targetedRes.total, 6);
    assert.deepEqual(
      targetedRes.items.map((i) => i.id),
      [ID_DIRECT_ACTIVE, ...expectedPublicOrder],
    );
    assert.equal(targetedRes.items[0].is_targeted_for_viewer, true);
    assert.equal(targetedRes.items[0].is_direct_booking, true);
    assert.equal("user_id" in targetedRes.items[0], false);
    assert.equal("preferred_tutor_profile_id" in targetedRes.items[0], false);

    // Batched schedule_slots formatted HH:MM and ordered by day_of_week asc, start_time asc
    assert.deepEqual(targetedRes.items[1].schedule_slots, [
      { day_of_week: "monday", start_time: "09:00", end_time: "10:30" },
      { day_of_week: "thursday", start_time: "18:00", end_time: "19:30" },
    ]);
  });

  await t.test("Stable pagination across pages and preserved total on empty out-of-range page", async () => {
    const p1 = await callListRpc(db, "authenticated", TARGETED_TUTOR, { page: 1, page_size: 2 });
    const p2 = await callListRpc(db, "authenticated", TARGETED_TUTOR, { page: 2, page_size: 2 });
    const p3 = await callListRpc(db, "authenticated", TARGETED_TUTOR, { page: 3, page_size: 2 });
    const pEmpty = await callListRpc(db, "authenticated", TARGETED_TUTOR, { page: 9, page_size: 2 });
    const pMaxInt = await callListRpc(db, "authenticated", TARGETED_TUTOR, { page: 2147483647, page_size: 50 });

    assert.equal(p1.total, 6);
    assert.equal(p2.total, 6);
    assert.equal(p3.total, 6);
    assert.equal(pEmpty.total, 6);
    assert.equal(pMaxInt.total, 6);
    assert.deepEqual(p1.items.map((i) => i.id), [ID_DIRECT_ACTIVE, ID_PUB_1]);
    assert.deepEqual(p2.items.map((i) => i.id), [ID_PUB_3_TIE_HIGH, ID_PUB_2_TIE_LOW]);
    assert.deepEqual(p3.items.map((i) => i.id), [ID_PUB_4_LITERAL, ID_PUB_5_HOUR]);
    assert.deepEqual(pEmpty.items, []);
    assert.deepEqual(pMaxInt.items, []);
  });

  await t.test("Filters preserve Vietnamese aliases, literal %, _ matching, online mode, and budget/price_unit rules", async () => {
    // Subject alias + additional_subjects match
    const subAlias = await callListRpc(db, "anon", null, { subject: "Lý" });
    assert.deepEqual(subAlias.items.map((i) => i.id), [ID_PUB_1]);

    // Literal '%' must NOT act as wildcard
    const subPct = await callListRpc(db, "anon", null, { subject: "100%" });
    assert.deepEqual(subPct.items.map((i) => i.id), [ID_PUB_4_LITERAL]);

    // Literal '_' in area/street must NOT act as single-char wildcard
    const areaUnderscore = await callListRpc(db, "anon", null, { area: "C_1" });
    assert.deepEqual(areaUnderscore.items.map((i) => i.id), [ID_PUB_2_TIE_LOW]);

    // Area alias (TP. Thủ Đức -> Thành phố Thủ Đức)
    const areaAlias = await callListRpc(db, "anon", null, { area: "TP. Thủ Đức" });
    assert.deepEqual(areaAlias.items.map((i) => i.id), [ID_PUB_1]);

    // Area 'Online' matches learning_mode = 'online'
    const areaOnline = await callListRpc(db, "anon", null, { area: "Online" });
    assert.deepEqual(areaOnline.items.map((i) => i.id), [ID_PUB_4_LITERAL, ID_PUB_5_HOUR]);

    // Budget filter with omitted price_unit defaults to 'session' (excludes legacy 'hour')
    const budgetSession = await callListRpc(db, "anon", null, { min_budget_vnd: 180000, max_budget_vnd: 200000 });
    assert.deepEqual(budgetSession.items.map((i) => i.id), [ID_PUB_3_TIE_HIGH, ID_PUB_2_TIE_LOW, ID_PUB_4_LITERAL]);

    // Explicit price_unit = 'hour' returns legacy 'hour' row
    const budgetHour = await callListRpc(db, "anon", null, { price_unit: "hour" });
    assert.deepEqual(budgetHour.items.map((i) => i.id), [ID_PUB_5_HOUR]);

    // Zero matches returns total = 0 and items = []
    const none = await callListRpc(db, "anon", null, { subject: "Sinh học" });
    assert.equal(none.total, 0);
    assert.deepEqual(none.items, []);
  });

  await t.test("Accepted direct invitation is excluded for targeted tutor, and suspended tutor loses direct visibility", async () => {
    await asRole(db, "authenticated", TARGETED_TUTOR, () =>
      db.query("select public.accept_direct_tuition_request($1)", [ID_DIRECT_ACTIVE]),
    );
    const afterAccept = await callListRpc(db, "authenticated", TARGETED_TUTOR, { page: 1, page_size: 12 });
    assert.equal(afterAccept.total, 5);
    assert.ok(!afterAccept.items.some((i) => i.id === ID_DIRECT_ACTIVE));

    // Seed another active direct booking and then suspend targeted tutor -> must not see direct booking
    const ID_DIRECT_2 = "20000000-0000-4000-8000-000000000003";
    await seedRequest(db, {
      id: ID_DIRECT_2,
      title: "Moi day truc tiep #2",
      preferredTutorProfileId: targetedProfileId,
      isDirectBooking: true,
      directBookingExpiresAt: "2099-01-01T00:00:00Z",
      createdAt: "2026-12-01T00:00:00Z",
    });
    const beforeSusp = await callListRpc(db, "authenticated", TARGETED_TUTOR, { page: 1, page_size: 12 });
    assert.equal(beforeSusp.items[0].id, ID_DIRECT_2);

    await db.query(
      "update public.tutor_profiles set verification_status = 'suspended', suspended_reason = 'Test suspension' where id = $1",
      [targetedProfileId],
    );
    const afterSusp = await callListRpc(db, "authenticated", TARGETED_TUTOR, { page: 1, page_size: 12 });
    assert.equal(afterSusp.total, 5);
    assert.ok(!afterSusp.items.some((i) => i.id === ID_DIRECT_2));
  });
});
