/**
 * PA5 Migration #20 Verification Suite (20261208180000_sync_payment_ticket_and_intrial_close.sql)
 *
 * Replays migrations 1..19, seeds pre-20 dirty rows to verify idempotent backfill on applying #20,
 * and asserts:
 *   1. Single-overload pg_proc invariants for complete_manual_disbursement, resolve_payment_exception,
 *      record_arbitration_decision, and close_tuition_request.
 *   2. R3 single exception: completing 'payment_exception' disbursement auto-resolves open
 *      'payment' support_tickets while leaving non-payment ('general') tickets untouched.
 *   3. R3 multiple exceptions: with 2 'exception' ledgers on one engagement, completing #1 keeps
 *      the 'payment' ticket open; completing #2 auto-resolves it to 'resolved'.
 *   4. R3 backfill: pre-existing open 'payment' ticket whose only exception ledger already had a
 *      'completed' disposition before #20 is auto-resolved upon applying #20.
 *   5. R4 'in_trial' cancellation & closure: cancelling a Postpaid 'in_trial' engagement without
 *      p_learner_reopen_consent transitions tuition_requests.status -> 'available' (preserving
 *      recruitment_paused_at) and allows close_tuition_request to succeed; pre-existing paused
 *      'in_trial' requests without active applications can be closed; active unpaused 'in_trial'
 *      requests with a 'trial_scheduled' application still reject with 'Use the owning class workflow'.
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
  admin: "00000000-0000-4000-8000-000000000301",
  learner: "00000000-0000-4000-8000-000000000302",
  tutorA: "00000000-0000-4000-8000-000000000303",
  tutorB: "00000000-0000-4000-8000-000000000304",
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

async function bootThrough19Migrations() {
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
    .filter((f) => f.endsWith(".sql") && f <= "20261208180000_sync_payment_ticket_and_intrial_close.sql")
    .sort();
  assert.equal(allSql.length, 20, `Expected 20 SQL migrations, found ${allSql.length}`);
  assert.equal(allSql[19], "20261208180000_sync_payment_ticket_and_intrial_close.sql");

  for (const file of allSql.slice(0, 19)) {
    await db.exec(fs.readFileSync(path.join(migrationsDir, file), "utf8"));
  }

  await db.exec(`
    insert into auth.users (id, email, email_confirmed_at) values
      ('${ACTORS.admin}', 'admin@example.com', now()),
      ('${ACTORS.learner}', 'learner@example.com', now()),
      ('${ACTORS.tutorA}', 'tutora@example.com', now()),
      ('${ACTORS.tutorB}', 'tutorb@example.com', now());

    insert into public.profiles (id, display_name, active_role, is_tutor, is_admin) values
      ('${ACTORS.admin}', 'Quản trị viên', 'learner', false, true),
      ('${ACTORS.learner}', 'Phụ huynh', 'learner', false, false),
      ('${ACTORS.tutorA}', 'Gia sư A', 'tutor', true, false),
      ('${ACTORS.tutorB}', 'Gia sư B', 'tutor', true, false)
    on conflict (id) do update set
      display_name = excluded.display_name,
      active_role = excluded.active_role,
      is_tutor = excluded.is_tutor,
      is_admin = excluded.is_admin;

    insert into public.tutor_profiles (
      account_id, verification_status, is_public, approved_applicant_group,
      approved_institution, approved_academic_details,
      approved_subjects, approved_grade_levels, teaching_formats, teaching_areas,
      approved_bio, approved_teaching_methods, approved_strengths
    ) values
      ('${ACTORS.tutorA}', 'verified', true, 'student', 'ĐH KHTN', 'Toán Tin', array['Toán'], array['grade_10'], array['online','in_person'], array['Quận 5'], 'Bio A', 'Method A', 'Strength A'),
      ('${ACTORS.tutorB}', 'verified', true, 'professional', 'ĐH Sư phạm', 'Toán', array['Toán'], array['grade_10'], array['online','in_person'], array['Quận 5'], 'Bio B', 'Method B', 'Strength B');
  `);

  for (const [tutorId, holder, accNo] of [
    [ACTORS.tutorA, "GIA SU A", "0071001234567"],
    [ACTORS.tutorB, "GIA SU B", "0071007654321"],
  ]) {
    const accRes = await asRole(db, "authenticated", tutorId, () =>
      db.query("select public.upsert_tutor_payout_account('970436', 'Vietcombank', $1, $2) as acc", [accNo, holder]),
    );
    await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query("select public.review_tutor_payout_account($1::uuid, 'verified', null)", [accRes.rows[0].acc.id]),
    );
  }

  return db;
}

async function createSelectedEngagement(db, pubKey, title, tutorId) {
  const reqId = (
    await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query(
        `select public.publish_tuition_request(
          $1::uuid,
          $2::jsonb,
          '[{"day_of_week":"saturday","start_time":"08:00","end_time":"12:00"}]'::jsonb,
          ''
        ) as id`,
        [
          pubKey,
          JSON.stringify({
            title,
            subject: "Toán",
            grade: "grade_10",
            budget: 200000,
            price_unit: "session",
            schedule_type: "flexible",
            sessions_per_week: 2,
            session_minutes: 90,
            learning_mode: "online",
          }),
        ],
      ),
    )
  ).rows[0].id;
  const appId = (
    await asRole(db, "authenticated", tutorId, () =>
      db.query(
        `insert into public.class_applications (request_id, tutor_id, proposed_rate, proposed_rate_unit, note)
         values ($1, $2, 200000, 'session', 'Ứng tuyển') returning id`,
        [reqId, tutorId],
      ),
    )
  ).rows[0].id;
  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query("select public.select_tuition_candidate($1::uuid)", [appId]),
  );
  const engId = (
    await db.query("select id from public.class_engagements where selected_application_id = $1", [appId])
  ).rows[0].id;
  return { reqId, appId, engId };
}

test("Migration #20: payment ticket auto-resolution (single, multi, backfill) & paused in_trial closure", async () => {
  const db = await bootThrough19Migrations();

  // --- A. Pre-#20 dirty rows for backfill testing ---
  // A1: Open 'payment' ticket whose only exception ledger already has a 'completed' disposition
  const backfillPay = await createSelectedEngagement(
    db,
    "70000000-0000-4000-8000-000000000001",
    "Toán 10 Backfill Ticket",
    ACTORS.tutorA,
  );
  const obBackfillId = (
    await asRole(db, "authenticated", ACTORS.tutorA, () =>
      db.query(
        "select public.commit_engagement_plan($1::uuid, '70000000-0000-4000-8000-000000000002'::uuid, 'postpaid', 1600000, 560000) as res",
        [backfillPay.engId],
      ),
    )
  ).rows[0].res.obligation_id;
  let ledBackfillId;
  await asRole(db, "service_role", null, async () => {
    ledBackfillId = (
      await db.query(
        `insert into public.payment_ledger (obligation_id, provider_transaction_id, amount_received_vnd, status, exception_reason, bank_completed_at)
         values ($1, 'TX-BF-20', 100000, 'exception', 'late', now() - interval '1 hour') returning id`,
        [obBackfillId],
      )
    ).rows[0].id;
    await db.query("update public.payment_obligations set status = 'exception' where id = $1", [obBackfillId]);
  });
  const tktBackfillId = (
    await asRole(db, "authenticated", ACTORS.tutorA, () =>
      db.query(
        "select public.submit_support_ticket($1::uuid, '70000000-0000-4000-8000-000000000003'::uuid, 'payment', 'Cần hoàn 100k bị đánh trễ', array[]::text[]) as res",
        [backfillPay.engId],
      ),
    )
  ).rows[0].res.ticket_id;
  const dispBfId = (
    await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query(
        `select public.resolve_payment_exception(
          $1::uuid, '70000000-0000-4000-8000-000000000004'::uuid,
          'refund_unapplied_transfer', 'Hoàn 100k ngoại lệ', 100000, false, '', $2::uuid, false
        ) as res`,
        [ledBackfillId, tktBackfillId],
      ),
    )
  ).rows[0].res.disposition_id;
  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query(
      "select public.complete_manual_disbursement('payment_exception', $1::uuid, '70000000-0000-4000-8000-000000000005'::uuid, 'FT-BF-20', $2)",
      [dispBfId, `${ACTORS.admin}/bf20.png`],
    ),
  );
  // Pre-#20 bug: ticket is still 'open' even though disposition is 'completed'
  assert.equal(
    (await db.query("select status from public.support_tickets where id = $1", [tktBackfillId])).rows[0].status,
    "open",
  );

  // A2: Pre-existing paused 'in_trial' request whose application was closed before #20
  const prePausedTrial = await createSelectedEngagement(
    db,
    "70000000-0000-4000-8000-000000000006",
    "Toán 10 Pre20 InTrial",
    ACTORS.tutorB,
  );
  await asRole(db, "service_role", null, async () => {
    await db.query("update public.class_applications set status = 'trial_scheduled' where id = $1", [prePausedTrial.appId]);
    await db.query("update public.tuition_requests set status = 'in_trial' where id = $1", [prePausedTrial.reqId]);
  });
  const tktTrialPreId = (
    await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query(
        "select public.submit_support_ticket($1::uuid, '70000000-0000-4000-8000-000000000007'::uuid, 'trial_dispute', 'Hủy trong giai đoạn thử', array[]::text[]) as res",
        [prePausedTrial.engId],
      ),
    )
  ).rows[0].res.ticket_id;
  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query(
      `select public.record_arbitration_decision(
        $1::uuid, '70000000-0000-4000-8000-000000000008'::uuid,
        'no_payout', 'Hủy lớp giai đoạn thử, chưa mở tuyển lại', null, null, 0, false, false, '', null, null
      )`,
      [tktTrialPreId],
    ),
  );
  // Pre-#20 bug: tuition_requests stays 'in_trial' + paused and close_tuition_request rejects
  assert.equal(
    (await db.query("select status from public.tuition_requests where id = $1", [prePausedTrial.reqId])).rows[0].status,
    "in_trial",
  );

  // --- B. Apply Migration #20 ---
  await db.exec(
    fs.readFileSync(path.join(migrationsDir, "20261208180000_sync_payment_ticket_and_intrial_close.sql"), "utf8"),
  );

  // 1. Verify single-overload pg_proc invariants
  for (const fn of [
    "complete_manual_disbursement",
    "resolve_payment_exception",
    "record_arbitration_decision",
    "close_tuition_request",
  ]) {
    const cnt = (
      await db.query(
        `select count(*)::int as c from pg_proc p
         join pg_namespace n on n.oid = p.pronamespace
         where n.nspname = 'public' and p.proname = $1`,
        [fn],
      )
    ).rows[0].c;
    assert.equal(cnt, 1, `Expected single overload for public.${fn}, got ${cnt}`);
  }

  // 2. Verify backfill auto-resolved pre-existing completed-exception payment ticket
  assert.equal(
    (await db.query("select status from public.support_tickets where id = $1", [tktBackfillId])).rows[0].status,
    "resolved",
  );

  // 3. Verify backfill lowered pre-existing paused 'in_trial' to 'available' and Learner can close it
  const preTrialRow = (
    await db.query("select status, recruitment_paused_at from public.tuition_requests where id = $1", [prePausedTrial.reqId])
  ).rows[0];
  assert.equal(preTrialRow.status, "available");
  assert.ok(preTrialRow.recruitment_paused_at);
  await asRole(db, "authenticated", ACTORS.learner, () =>
    db.query("select public.close_tuition_request($1::uuid, 'Đóng yêu cầu sau hủy thử')", [prePausedTrial.reqId]),
  );
  assert.equal(
    (await db.query("select status from public.tuition_requests where id = $1", [prePausedTrial.reqId])).rows[0].status,
    "cancelled",
  );

  // --- C. Runtime R3 tests: single + multiple exceptions + non-payment ticket preservation ---
  const multiExc = await createSelectedEngagement(
    db,
    "70000000-0000-4000-8000-000000000009",
    "Toán 10 Multi Exc Ticket",
    ACTORS.tutorA,
  );
  const obMultiId = (
    await asRole(db, "authenticated", ACTORS.tutorA, () =>
      db.query(
        "select public.commit_engagement_plan($1::uuid, '70000000-0000-4000-8000-000000000010'::uuid, 'prepaid', 1600000, 480000) as res",
        [multiExc.engId],
      ),
    )
  ).rows[0].res.obligation_id;
  let led1Id;
  let led2Id;
  await asRole(db, "service_role", null, async () => {
    led1Id = (
      await db.query(
        `insert into public.payment_ledger (obligation_id, provider_transaction_id, amount_received_vnd, status, exception_reason, bank_completed_at)
         values ($1, 'TX-M1', 480000, 'exception', 'late', now() - interval '2 hours') returning id`,
        [obMultiId],
      )
    ).rows[0].id;
    led2Id = (
      await db.query(
        `insert into public.payment_ledger (obligation_id, provider_transaction_id, amount_received_vnd, status, exception_reason, bank_completed_at)
         values ($1, 'TX-M2', 480000, 'exception', 'duplicate', now() - interval '1 hour') returning id`,
        [obMultiId],
      )
    ).rows[0].id;
    await db.query("update public.payment_obligations set status = 'exception' where id = $1", [obMultiId]);
  });

  const tktPayId = (
    await asRole(db, "authenticated", ACTORS.tutorA, () =>
      db.query(
        "select public.submit_support_ticket($1::uuid, '70000000-0000-4000-8000-000000000011'::uuid, 'payment', 'Hoàn 2 khoản chuyển ngoại lệ', array[]::text[]) as res",
        [multiExc.engId],
      ),
    )
  ).rows[0].res.ticket_id;
  const tktGenId = (
    await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query(
        "select public.submit_support_ticket($1::uuid, '70000000-0000-4000-8000-000000000012'::uuid, 'general', 'Phiếu chung cần giữ mở', array[]::text[]) as res",
        [multiExc.engId],
      ),
    )
  ).rows[0].res.ticket_id;

  const disp1Id = (
    await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query(
        `select public.resolve_payment_exception(
          $1::uuid, '70000000-0000-4000-8000-000000000013'::uuid,
          'refund_unapplied_transfer', 'Hoàn khoản 1', 480000, false, '', $2::uuid, false
        ) as res`,
        [led1Id, tktPayId],
      ),
    )
  ).rows[0].res.disposition_id;
  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query(
      "select public.complete_manual_disbursement('payment_exception', $1::uuid, '70000000-0000-4000-8000-000000000014'::uuid, 'FT-M1', $2)",
      [disp1Id, `${ACTORS.admin}/m1.png`],
    ),
  );
  // Ledger #2 still unhandled -> payment ticket MUST stay open
  assert.equal(
    (await db.query("select status from public.support_tickets where id = $1", [tktPayId])).rows[0].status,
    "open",
  );

  // Complete ledger #2 -> payment ticket MUST auto-resolve, general ticket MUST stay open
  const disp2Id = (
    await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query(
        `select public.resolve_payment_exception(
          $1::uuid, '70000000-0000-4000-8000-000000000015'::uuid,
          'refund_unapplied_transfer', 'Hoàn khoản 2', 480000, false, '', $2::uuid, false
        ) as res`,
        [led2Id, tktPayId],
      ),
    )
  ).rows[0].res.disposition_id;
  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query(
      "select public.complete_manual_disbursement('payment_exception', $1::uuid, '70000000-0000-4000-8000-000000000016'::uuid, 'FT-M2', $2)",
      [disp2Id, `${ACTORS.admin}/m2.png`],
    ),
  );
  assert.equal(
    (await db.query("select status from public.support_tickets where id = $1", [tktPayId])).rows[0].status,
    "resolved",
  );
  assert.equal(
    (await db.query("select status from public.support_tickets where id = $1", [tktGenId])).rows[0].status,
    "open",
  );

  // --- D. Runtime R4 tests: live Postpaid in_trial cancellation -> close_tuition_request + active guard ---
  const liveTrial = await createSelectedEngagement(
    db,
    "70000000-0000-4000-8000-000000000017",
    "Toán 10 Live InTrial",
    ACTORS.tutorB,
  );
  await asRole(db, "service_role", null, async () => {
    await db.query("update public.class_applications set status = 'trial_scheduled' where id = $1", [liveTrial.appId]);
    await db.query("update public.tuition_requests set status = 'in_trial' where id = $1", [liveTrial.reqId]);
  });

  // Active unpaused 'in_trial' request with trial_scheduled application MUST reject close_tuition_request
  await assert.rejects(
    asRole(db, "authenticated", ACTORS.learner, () =>
      db.query("select public.close_tuition_request($1::uuid, 'Không thể đóng khi đang dạy thử')", [liveTrial.reqId]),
    ),
    /Use the owning class workflow/i,
  );

  const tktLiveTrialId = (
    await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query(
        "select public.submit_support_ticket($1::uuid, '70000000-0000-4000-8000-000000000018'::uuid, 'trial_dispute', 'Hủy dạy thử trực tiếp', array[]::text[]) as res",
        [liveTrial.engId],
      ),
    )
  ).rows[0].res.ticket_id;
  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query(
      `select public.record_arbitration_decision(
        $1::uuid, '70000000-0000-4000-8000-000000000019'::uuid,
        'no_payout', 'Hủy lớp in_trial và tạm dừng tuyển', null, null, 0, false, false, '', null, null
      )`,
      [tktLiveTrialId],
    ),
  );
  const liveAfterCancel = (
    await db.query("select status, recruitment_paused_at, recruitment_pause_reason from public.tuition_requests where id = $1", [
      liveTrial.reqId,
    ])
  ).rows[0];
  assert.equal(liveAfterCancel.status, "available");
  assert.ok(liveAfterCancel.recruitment_paused_at);
  assert.equal(liveAfterCancel.recruitment_pause_reason, "class_cancelled");

  await asRole(db, "authenticated", ACTORS.learner, () =>
    db.query("select public.close_tuition_request($1::uuid, 'Đóng hẳn yêu cầu')", [liveTrial.reqId]),
  );
  assert.equal(
    (await db.query("select status from public.tuition_requests where id = $1", [liveTrial.reqId])).rows[0].status,
    "cancelled",
  );
});
