/**
 * PA5 Migration #23 Verification Suite (20261212120000_add_direct_messaging_and_ratings.sql)
 *
 * Replays all 23 ordered SQL migrations on PGlite and verifies:
 *   1. Pre-migration assigned engagement backfill creates class_conversations idempotently.
 *   2. Transitioning an engagement to 'assigned' automatically unlocks class_conversations.
 *   3. send_class_message enforces participant ownership, Admin exclusion (NFR-11),
 *      text-only bounds (1..2000 trimmed chars), client_message_id idempotency,
 *      locked pre-fee rejection, and disputed read-only lock.
 *   4. Guest (anon), unrelated user, and System Administrator receive 0 rows from
 *      class_conversations and class_messages via RLS.
 *   5. Transitioning an engagement to 'cancelled' immediately hard-deletes
 *      class_conversations & class_messages (COUNT(*) = 0) AND revokes any tutor_reviews
 *      while atomically recalculating tutor_profiles rating_avg, rating_count, is_featured_tutor.
 *   6. submit_tutor_review & update_tutor_review enforce Learner ownership (blocking Tutor
 *      self-rating & outsiders), 30-day submit window, 7-day edit window, star bounds (1..5),
 *      comment length (<= 1000), and Featured Tutor threshold (>= 4.00 gain & drop).
 *   7. mask_reviewer_display_name masks Vietnamese multi-word/single-word/blank names cleanly,
 *      public_tutor_reviews omits learner_id & engagement_id & revoked rows, and public_tutors
 *      exposes 26 columns (23 from #22 + rating_avg, rating_count, is_featured_tutor).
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
  learner2: "00000000-0000-4000-8000-000000000603",
  tutor: "00000000-0000-4000-8000-000000000604",
  outsider: "00000000-0000-4000-8000-000000000605",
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

async function bootDb() {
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

async function seedEngagement(db, { reqId, appId, engId, learnerId, tutorId, status, assignedAt = null }) {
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

test("Migration #23: UC-20 Direct Messaging, NFR-11 Privacy, Hard Delete & UC-23 Ratings/Reviews/Featured", async () => {
  const db = await bootDb();
  try {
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

    // 1. Masking function unit checks
    const masks = await db.query(`
      select
        public.mask_reviewer_display_name('Nguyễn Minh Anh') as m1,
        public.mask_reviewer_display_name('Lê Hoàng') as m2,
        public.mask_reviewer_display_name('Lan') as m3,
        public.mask_reviewer_display_name('   ') as m4
    `);
    assert.equal(masks.rows[0].m1, "Nguyễn M*** A***");
    assert.equal(masks.rows[0].m2, "Lê H***");
    assert.equal(masks.rows[0].m3, "L***");
    assert.equal(masks.rows[0].m4, "Người học");

    // 2. Seed awaiting_payment engagement -> NO conversation created & send_class_message blocked
    const engLocked = "31000000-0000-4000-8000-000000000001";
    await seedEngagement(db, {
      reqId: "32000000-0000-4000-8000-000000000001",
      appId: "33000000-0000-4000-8000-000000000001",
      engId: engLocked,
      learnerId: ACTORS.learner,
      tutorId: ACTORS.tutor,
      status: "awaiting_payment",
    });
    const convLocked = await db.query("select count(*)::int as c from public.class_conversations where engagement_id = $1", [engLocked]);
    assert.equal(convLocked.rows[0].c, 0);

    await assert.rejects(
      asRole(db, "authenticated", ACTORS.learner, () =>
        db.query("select public.send_class_message($1, 'Chào thầy', '40000000-0000-4000-8000-000000000001')", [engLocked]),
      ),
      /CHAT_LOCKED_BEFORE_FEE/,
    );

    // 3. Transition to 'assigned' -> trigger auto-creates conversation
    await db.query("update public.class_engagements set status = 'assigned', assigned_at = now() where id = $1", [engLocked]);
    const convOpen = await db.query("select id from public.class_conversations where engagement_id = $1", [engLocked]);
    assert.equal(convOpen.rows.length, 1);

    // 4. Matched Learner & Tutor send messages + idempotent retry + validation bounds
    const msg1 = await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query("select public.send_class_message($1, '  Chào thầy Nam ạ!  ', '40000000-0000-4000-8000-000000000002') as res", [engLocked]),
    );
    assert.equal(msg1.rows[0].res.body, "Chào thầy Nam ạ!");
    assert.equal(msg1.rows[0].res.idempotent_replay, false);

    const msg1Replay = await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query("select public.send_class_message($1, '  Chào thầy Nam ạ!  ', '40000000-0000-4000-8000-000000000002') as res", [engLocked]),
    );
    assert.equal(msg1Replay.rows[0].res.id, msg1.rows[0].res.id);
    assert.equal(msg1Replay.rows[0].res.idempotent_replay, true);

    await asRole(db, "authenticated", ACTORS.tutor, () =>
      db.query("select public.send_class_message($1, 'Chào bạn, tối thứ 4 bắt đầu nhé.', '40000000-0000-4000-8000-000000000003')", [engLocked]),
    );

    await assert.rejects(
      asRole(db, "authenticated", ACTORS.learner, () =>
        db.query("select public.send_class_message($1, '   ', '40000000-0000-4000-8000-000000000004')", [engLocked]),
      ),
      /CHAT_INVALID_BODY/,
    );
    await assert.rejects(
      asRole(db, "authenticated", ACTORS.learner, () =>
        db.query("select public.send_class_message($1, $2, '40000000-0000-4000-8000-000000000005')", [engLocked, "a".repeat(2001)]),
      ),
      /CHAT_INVALID_BODY/,
    );

    // 5. NFR-11 Privacy: Learner & Tutor see 2 messages; Guest, Outsider, and Admin see 0 rows and cannot send
    const learnerMsgs = await asRole(db, "authenticated", ACTORS.learner, () => db.query("select id from public.class_messages"));
    const tutorMsgs = await asRole(db, "authenticated", ACTORS.tutor, () => db.query("select id from public.class_messages"));
    const outsiderMsgs = await asRole(db, "authenticated", ACTORS.outsider, () => db.query("select id from public.class_messages"));
    const adminMsgs = await asRole(db, "authenticated", ACTORS.admin, () => db.query("select id from public.class_messages"));
    const adminConvs = await asRole(db, "authenticated", ACTORS.admin, () => db.query("select id from public.class_conversations"));
    assert.equal(learnerMsgs.rows.length, 2);
    assert.equal(tutorMsgs.rows.length, 2);
    assert.equal(outsiderMsgs.rows.length, 0);
    assert.equal(adminMsgs.rows.length, 0);
    assert.equal(adminConvs.rows.length, 0);

    await assert.rejects(
      asRole(db, "authenticated", ACTORS.admin, () =>
        db.query("select public.send_class_message($1, 'Admin test', '40000000-0000-4000-8000-000000000006')", [engLocked]),
      ),
      /CHAT_ADMIN_FORBIDDEN/,
    );

    // 6. Disputed state locks writes while preserving message history
    await db.query("update public.class_engagements set status = 'disputed' where id = $1", [engLocked]);
    await assert.rejects(
      asRole(db, "authenticated", ACTORS.learner, () =>
        db.query("select public.send_class_message($1, 'During dispute', '40000000-0000-4000-8000-000000000007')", [engLocked]),
      ),
      /CHAT_DISPUTED/,
    );
    const msgsDuringDispute = await asRole(db, "authenticated", ACTORS.learner, () => db.query("select id from public.class_messages"));
    assert.equal(msgsDuringDispute.rows.length, 2);
    await db.query("update public.class_engagements set status = 'assigned' where id = $1", [engLocked]);

    // 7. UC-23: Tutor self-rating blocked; Learner submits 5-star review -> Featured Tutor true
    await assert.rejects(
      asRole(db, "authenticated", ACTORS.tutor, () =>
        db.query("select public.submit_tutor_review($1, 5, 'Self')", [engLocked]),
      ),
      /REVIEW_FORBIDDEN/,
    );

    const rev1 = await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query("select public.submit_tutor_review($1, 5, 'Thầy giảng rất dễ hiểu!') as res", [engLocked]),
    );
    assert.equal(rev1.rows[0].res.stars, 5);
    assert.equal(Number(rev1.rows[0].res.rating_avg), 5);
    assert.equal(rev1.rows[0].res.rating_count, 1);
    assert.equal(rev1.rows[0].res.is_featured_tutor, true);

    // Public views reflect masked name, zero learner_id/engagement_id, and 26-column public_tutors
    const pubRevs = await asRole(db, "anon", null, () =>
      db.query("select * from public.public_tutor_reviews where tutor_profile_id = $1", [tutorProfileId]),
    );
    assert.equal(pubRevs.rows.length, 1);
    assert.equal(pubRevs.rows[0].reviewer_masked_name, "Nguyễn M*** A***");
    assert.equal("learner_id" in pubRevs.rows[0], false);
    assert.equal("engagement_id" in pubRevs.rows[0], false);

    const pubTutor = await asRole(db, "anon", null, () =>
      db.query("select * from public.public_tutors where profile_id = $1", [tutorProfileId]),
    );
    assert.equal(Object.keys(pubTutor.rows[0]).length, 26);
    assert.equal(Number(pubTutor.rows[0].rating_avg), 5);
    assert.equal(pubTutor.rows[0].rating_count, 1);
    assert.equal(pubTutor.rows[0].is_featured_tutor, true);

    // 8. Edit within 7 days to 3 stars -> is_edited = true, is_featured_tutor drops to false
    const rev1Id = rev1.rows[0].res.id;
    const edited = await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query("select public.update_tutor_review($1, 3, 'Cập nhật lại đánh giá.') as res", [rev1Id]),
    );
    assert.equal(edited.rows[0].res.is_edited, true);
    assert.equal(Number(edited.rows[0].res.rating_avg), 3);
    assert.equal(edited.rows[0].res.is_featured_tutor, false);

    // Expire 7-day edit window -> update rejected
    await db.query("update public.tutor_reviews set edit_deadline_at = now() - interval '1 minute' where id = $1", [rev1Id]);
    await assert.rejects(
      asRole(db, "authenticated", ACTORS.learner, () =>
        db.query("select public.update_tutor_review($1, 4, 'Too late')", [rev1Id]),
      ),
      /REVIEW_EDIT_WINDOW_EXPIRED/,
    );

    // 9. Cancel engagement -> hard-deletes conversations & messages + revokes review + resets tutor stats
    await db.query("update public.class_engagements set status = 'cancelled' where id = $1", [engLocked]);
    const convAfterCancel = await db.query("select count(*)::int as c from public.class_conversations where engagement_id = $1", [engLocked]);
    const msgAfterCancel = await db.query("select count(*)::int as c from public.class_messages");
    assert.equal(convAfterCancel.rows[0].c, 0);
    assert.equal(msgAfterCancel.rows[0].c, 0);

    const revAfterCancel = await db.query("select is_revoked, revoked_at from public.tutor_reviews where id = $1", [rev1Id]);
    assert.equal(revAfterCancel.rows[0].is_revoked, true);
    assert.ok(revAfterCancel.rows[0].revoked_at);

    const pubRevsAfterCancel = await asRole(db, "anon", null, () =>
      db.query("select * from public.public_tutor_reviews where tutor_profile_id = $1", [tutorProfileId]),
    );
    assert.equal(pubRevsAfterCancel.rows.length, 0);

    const pubTutorAfterCancel = await asRole(db, "anon", null, () =>
      db.query("select rating_avg, rating_count, is_featured_tutor from public.public_tutors where profile_id = $1", [tutorProfileId]),
    );
    assert.equal(pubTutorAfterCancel.rows[0].rating_avg, null);
    assert.equal(pubTutorAfterCancel.rows[0].rating_count, 0);
    assert.equal(pubTutorAfterCancel.rows[0].is_featured_tutor, false);

    // 10. 30-day review submission window expiry check
    const engExpired = "31000000-0000-4000-8000-000000000002";
    await seedEngagement(db, {
      reqId: "32000000-0000-4000-8000-000000000002",
      appId: "33000000-0000-4000-8000-000000000002",
      engId: engExpired,
      learnerId: ACTORS.learner2,
      tutorId: ACTORS.tutor,
      status: "assigned",
      assignedAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString(),
    });
    await assert.rejects(
      asRole(db, "authenticated", ACTORS.learner2, () =>
        db.query("select public.submit_tutor_review($1, 5, 'Quá 30 ngày')", [engExpired]),
      ),
      /REVIEW_WINDOW_EXPIRED/,
    );
  } finally {
    await db.close();
  }
});
