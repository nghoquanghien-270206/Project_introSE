/**
 * PA5 Migration #19 Verification Suite (20261207180000_sync_exception_and_pause_states.sql)
 *
 * Replays migrations 1..18, seeds pre-19 dirty rows to verify idempotent backfill on applying #19,
 * and asserts:
 *   1. resolve_payment_exception (refund_unapplied_transfer & apply_or_close_no_refund) transitions
 *      'exception' obligations -> 'cancelled' (never downgrading 'paid'), transitions un-assigned
 *      'disputed' engagements -> 'cancelled', closes selected class_applications -> 'closed_unselected',
 *      pauses request when p_learner_reopen_consent = false, and reopens when true.
 *   2. complete_manual_disbursement('payment_exception', ...) clears stuck 'exception' obligations.
 *   3. record_arbitration_decision cancels 'exception' obligations and replaces stale 'selection_expired'
 *      with 'class_cancelled'.
 *   4. close_tuition_request clears recruitment_paused_at and recruitment_pause_reason.
 *   5. reopen_engagement_recruitment succeeds for Admin with consent = true and rejects consent = false.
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
  admin: "00000000-0000-4000-8000-000000000201",
  learner: "00000000-0000-4000-8000-000000000202",
  tutorA: "00000000-0000-4000-8000-000000000203",
  tutorB: "00000000-0000-4000-8000-000000000204",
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

async function bootThrough18Migrations() {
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
    .filter((f) => f.endsWith(".sql") && f <= "20261207180000_sync_exception_and_pause_states.sql")
    .sort();
  assert.equal(allSql.length, 19, `Expected 19 SQL migrations, found ${allSql.length}`);
  assert.equal(allSql[18], "20261207180000_sync_exception_and_pause_states.sql");

  for (const file of allSql.slice(0, 18)) {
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

  const accRes = await asRole(db, "authenticated", ACTORS.tutorA, () =>
    db.query("select public.upsert_tutor_payout_account('970436', 'Vietcombank', '0071001234567', 'GIA SU A') as acc"),
  );
  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query("select public.review_tutor_payout_account($1::uuid, 'verified', null)", [accRes.rows[0].acc.id]),
  );

  return db;
}

test("Migration #19: backfill, resolve_payment_exception sync, complete_manual_disbursement, arbitration pause refresh, close_tuition_request & Admin reopen", async () => {
  const db = await bootThrough18Migrations();

  // --- A. Seed dirty pre-#19 rows BEFORE applying Migration #19 ---
  const reqDirtyRes = await asRole(db, "authenticated", ACTORS.learner, () =>
    db.query(
      `select public.publish_tuition_request(
        '10000000-0000-4000-8000-000000000001'::uuid,
        '{"title":"Toán 10 Backfill","subject":"Toán","grade":"grade_10","budget":200000,"price_unit":"session","schedule_type":"flexible","sessions_per_week":2,"session_minutes":90,"learning_mode":"online"}'::jsonb,
        '[{"day_of_week":"saturday","start_time":"08:00","end_time":"12:00"}]'::jsonb,
        ''
      ) as id`,
    ),
  );
  const reqDirtyId = reqDirtyRes.rows[0].id;
  const appDirtyRes = await asRole(db, "authenticated", ACTORS.tutorA, () =>
    db.query(
      `insert into public.class_applications (request_id, tutor_id, proposed_rate, proposed_rate_unit, note)
       values ($1, $2, 200000, 'session', 'Ứng tuyển') returning id`,
      [reqDirtyId, ACTORS.tutorA],
    ),
  );
  const appDirtyId = appDirtyRes.rows[0].id;
  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query("select public.select_tuition_candidate($1::uuid)", [appDirtyId]),
  );
  const engDirtyRow = (
    await db.query("select id from public.class_engagements where selected_application_id = $1", [appDirtyId])
  ).rows[0];
  const commitDirty = await asRole(db, "authenticated", ACTORS.tutorA, () =>
    db.query(
      "select public.commit_engagement_plan($1::uuid, '10000000-0000-4000-8000-000000000002'::uuid, 'prepaid', 1600000, 480000) as res",
      [engDirtyRow.id],
    ),
  );
  const obDirtyId = commitDirty.rows[0].res.obligation_id;
  let dirtyLedId;
  await asRole(db, "service_role", null, async () => {
    const lr = await db.query(
      `insert into public.payment_ledger (obligation_id, provider_transaction_id, amount_received_vnd, status, exception_reason, bank_completed_at)
       values ($1, 'TX-DIRTY-1', 480000, 'exception', 'late', now()) returning id`,
      [obDirtyId],
    );
    dirtyLedId = lr.rows[0].id;
    await db.query("update public.payment_obligations set status = 'exception' where id = $1", [obDirtyId]);
    await db.query("update public.class_engagements set status = 'disputed' where id = $1", [engDirtyRow.id]);
  });
  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query(
      `select public.resolve_payment_exception(
        $1::uuid, '10000000-0000-4000-8000-000000000003'::uuid,
        'apply_or_close_no_refund', 'Đã xử lý trước Migration 19', 0, false, ''
      )`,
      [dirtyLedId],
    ),
  );

  // Also seed an explicitly closed request that retained recruitment_paused_at pre-#19
  const reqClosedRes = await asRole(db, "authenticated", ACTORS.learner, () =>
    db.query(
      `select public.publish_tuition_request(
        '10000000-0000-4000-8000-000000000004'::uuid,
        '{"title":"Toán 10 Đã đóng","subject":"Toán","grade":"grade_10","budget":200000,"price_unit":"session","schedule_type":"flexible","sessions_per_week":2,"session_minutes":90,"learning_mode":"online"}'::jsonb,
        '[{"day_of_week":"sunday","start_time":"08:00","end_time":"12:00"}]'::jsonb,
        ''
      ) as id`,
    ),
  );
  const reqClosedDirtyId = reqClosedRes.rows[0].id;
  await asRole(db, "service_role", null, () =>
    db.query(
      `update public.tuition_requests
       set status = 'cancelled', closure_reason = 'Không còn nhu cầu', closed_at = now(),
           recruitment_paused_at = now(), recruitment_pause_reason = 'selection_expired'
       where id = $1`,
      [reqClosedDirtyId],
    ),
  );

  // Apply Migration #19!
  await db.exec(
    fs.readFileSync(path.join(migrationsDir, "20261207180000_sync_exception_and_pause_states.sql"), "utf8"),
  );

  // Verify backfill cleaned both dirty cases
  const backfilledDirty = (
    await db.query(
      `select po.status as ob_status, ce.status as ce_status, ca.status as app_status,
              tr.recruitment_paused_at, tr.recruitment_pause_reason
       from public.class_engagements ce
       join public.payment_obligations po on po.id = $1
       join public.class_applications ca on ca.id = ce.selected_application_id
       join public.tuition_requests tr on tr.id = ce.tuition_request_id
       where ce.id = $2`,
      [obDirtyId, engDirtyRow.id],
    )
  ).rows[0];
  assert.equal(backfilledDirty.ob_status, "cancelled");
  assert.equal(backfilledDirty.ce_status, "cancelled");
  assert.equal(backfilledDirty.app_status, "closed_unselected");
  assert.ok(backfilledDirty.recruitment_paused_at);

  const backfilledClosed = (
    await db.query(
      "select status, recruitment_paused_at, recruitment_pause_reason from public.tuition_requests where id = $1",
      [reqClosedDirtyId],
    )
  ).rows[0];
  assert.equal(backfilledClosed.status, "cancelled");
  assert.equal(backfilledClosed.recruitment_paused_at, null);
  assert.equal(backfilledClosed.recruitment_pause_reason, "");

  // --- B. New Migration #19 flows ---
  // Confirm single 9-arg resolve_payment_exception overload & single 12-arg record_arbitration_decision overload
  const overloadCount = (
    await db.query(
      `select count(*)::int as cnt from pg_proc p
       join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname = 'resolve_payment_exception'`,
    )
  ).rows[0].cnt;
  assert.equal(overloadCount, 1);

  const arbOverloadCount = (
    await db.query(
      `select count(*)::int as cnt from pg_proc p
       join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname = 'record_arbitration_decision'`,
    )
  ).rows[0].cnt;
  assert.equal(arbOverloadCount, 1);

  // 1. Live request with TutorA (selected) & TutorB (reserve pending), simulate late exception -> resolve_payment_exception(refund_unapplied_transfer) with reopen = false
  const reqLiveId = (
    await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query(
        `select public.publish_tuition_request(
          '20000000-0000-4000-8000-000000000001'::uuid,
          '{"title":"Toán 10 Ôn thi HK2","subject":"Toán","grade":"grade_10","budget":200000,"price_unit":"session","schedule_type":"flexible","sessions_per_week":2,"session_minutes":90,"learning_mode":"online"}'::jsonb,
          '[{"day_of_week":"saturday","start_time":"14:00","end_time":"18:00"}]'::jsonb,
          ''
        ) as id`,
      ),
    )
  ).rows[0].id;
  const appAId = (
    await asRole(db, "authenticated", ACTORS.tutorA, () =>
      db.query(
        `insert into public.class_applications (request_id, tutor_id, proposed_rate, proposed_rate_unit, note)
         values ($1, $2, 200000, 'session', 'A') returning id`,
        [reqLiveId, ACTORS.tutorA],
      ),
    )
  ).rows[0].id;
  const appBId = (
    await asRole(db, "authenticated", ACTORS.tutorB, () =>
      db.query(
        `insert into public.class_applications (request_id, tutor_id, proposed_rate, proposed_rate_unit, note)
         values ($1, $2, 200000, 'session', 'B') returning id`,
        [reqLiveId, ACTORS.tutorB],
      ),
    )
  ).rows[0].id;

  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query("select public.select_tuition_candidate($1::uuid)", [appAId]),
  );
  const engLiveId = (
    await db.query("select id from public.class_engagements where selected_application_id = $1", [appAId])
  ).rows[0].id;
  const obLiveId = (
    await asRole(db, "authenticated", ACTORS.tutorA, () =>
      db.query(
        "select public.commit_engagement_plan($1::uuid, '20000000-0000-4000-8000-000000000002'::uuid, 'prepaid', 1600000, 480000) as res",
        [engLiveId],
      ),
    )
  ).rows[0].res.obligation_id;

  let excLedId;
  await asRole(db, "service_role", null, async () => {
    const lr = await db.query(
      `insert into public.payment_ledger (obligation_id, provider_transaction_id, amount_received_vnd, status, exception_reason, bank_completed_at)
       values ($1, 'TX-LIVE-EXC', 480000, 'exception', 'late', now()) returning id`,
      [obLiveId],
    );
    excLedId = lr.rows[0].id;
    await db.query("update public.payment_obligations set status = 'exception' where id = $1", [obLiveId]);
    await db.query("update public.class_engagements set status = 'disputed' where id = $1", [engLiveId]);
    await db.query(
      "update public.tuition_requests set recruitment_paused_at = now(), recruitment_pause_reason = 'selection_expired' where id = $1",
      [reqLiveId],
    );
  });

  const excRes = await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query(
      `select public.resolve_payment_exception(
        $1::uuid, '20000000-0000-4000-8000-000000000003'::uuid,
        'refund_unapplied_transfer', 'Hoàn lại tiền chuyển khoản sau hạn QR', 480000, false, '', null, false
      ) as res`,
      [excLedId],
    ),
  );
  const dispId = excRes.rows[0].res.disposition_id;
  assert.equal(excRes.rows[0].res.status, "approved");

  const afterExc = (
    await db.query(
      `select po.status as ob_status, ce.status as ce_status, ca.status as app_status, tr.recruitment_paused_at
       from public.class_engagements ce
       join public.payment_obligations po on po.id = $1
       join public.class_applications ca on ca.id = ce.selected_application_id
       join public.tuition_requests tr on tr.id = ce.tuition_request_id
       where ce.id = $2`,
      [obLiveId, engLiveId],
    )
  ).rows[0];
  assert.equal(afterExc.ob_status, "cancelled");
  assert.equal(afterExc.ce_status, "cancelled");
  assert.equal(afterExc.app_status, "closed_unselected");
  assert.ok(afterExc.recruitment_paused_at);

  // 2. complete_manual_disbursement resets even if obligation were still marked 'exception'
  await asRole(db, "service_role", null, () =>
    db.query("update public.payment_obligations set status = 'exception' where id = $1", [obLiveId]),
  );
  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query(
      `select public.complete_manual_disbursement(
        'payment_exception', $1::uuid, '20000000-0000-4000-8000-000000000004'::uuid,
        'FT-EXC-REF-1', $2
      )`,
      [dispId, `${ACTORS.admin}/exc-proof.png`],
    ),
  );
  const obAfterManual = (
    await db.query("select status from public.payment_obligations where id = $1", [obLiveId])
  ).rows[0].status;
  assert.equal(obAfterManual, "cancelled");

  // 3. reopen_engagement_recruitment rejects consent = false and succeeds for Admin with consent = true
  await assert.rejects(
    asRole(db, "authenticated", ACTORS.admin, () =>
      db.query(
        "select public.reopen_engagement_recruitment($1::uuid, '20000000-0000-4000-8000-000000000005'::uuid, false)",
        [engLiveId],
      ),
    ),
    /consent/i,
  );
  const adminReopen = await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query(
      "select public.reopen_engagement_recruitment($1::uuid, '20000000-0000-4000-8000-000000000006'::uuid, true) as res",
      [engLiveId],
    ),
  );
  assert.equal(adminReopen.rows[0].res.status, "available");

  // 4. Select TutorB -> simulate stale 'selection_expired' + ticket -> record_arbitration_decision cancels exception obligation & overwrites reason to 'class_cancelled'
  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query("select public.select_tuition_candidate($1::uuid)", [appBId]),
  );
  const engBId = (
    await db.query(
      "select id from public.class_engagements where selected_application_id = $1 and status <> 'cancelled'",
      [appBId],
    )
  ).rows[0].id;
  const obBId = (
    await asRole(db, "authenticated", ACTORS.tutorB, () =>
      db.query(
        "select public.commit_engagement_plan($1::uuid, '20000000-0000-4000-8000-000000000007'::uuid, 'prepaid', 1600000, 480000) as res",
        [engBId],
      ),
    )
  ).rows[0].res.obligation_id;
  await asRole(db, "service_role", null, async () => {
    await db.query(
      `insert into public.tutor_payout_accounts (
         account_id, bank_code, bank_name, account_number_last4, account_number_ref,
         account_holder_name, verification_status, is_default, is_active
       ) values (
         $1, '970436', 'Vietcombank', '2222', '0071000002222',
         'GIA SU B', 'verified', true, true
       )`,
      [ACTORS.tutorB],
    );
    await db.query(
      `insert into public.payment_ledger (obligation_id, provider_transaction_id, amount_received_vnd, status, exception_reason, bank_completed_at)
       values ($1, 'TX-B-UNAPPLIED', 480000, 'exception', 'late', now())`,
      [obBId],
    );
    await db.query("update public.payment_obligations set status = 'exception' where id = $1", [obBId]);
    await db.query(
      "update public.tuition_requests set recruitment_paused_at = now(), recruitment_pause_reason = 'selection_expired' where id = $1",
      [reqLiveId],
    );
  });
  const tktId = (
    await asRole(db, "authenticated", ACTORS.tutorB, () =>
      db.query(
        "select public.submit_support_ticket($1::uuid, '20000000-0000-4000-8000-000000000008'::uuid, 'payment', 'Đóng ngoại lệ qua hỗ trợ', array[]::text[]) as res",
        [engBId],
      ),
    )
  ).rows[0].res.ticket_id;

  const arbUnappliedRes = (
    await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query(
        `select public.record_arbitration_decision(
          $1::uuid, '20000000-0000-4000-8000-000000000009'::uuid,
          'approve_unapplied_payment_refund', 'Đồng ý hoàn tiền và đóng lượt chọn',
          null, null, 480000, false, false, '', null
        ) as res`,
        [tktId],
      ),
    )
  ).rows[0].res;
  assert.ok(arbUnappliedRes.disposition_id, "approve_unapplied_payment_refund must create a payment_exception_dispositions row");

  const afterArb = (
    await db.query(
      `select po.status as ob_status, tr.recruitment_pause_reason,
              ped.disposition, ped.status as disp_status, ped.approved_refund_vnd
       from public.payment_obligations po
       join public.tuition_requests tr on tr.id = $2
       join public.payment_exception_dispositions ped on ped.id = $3
       where po.id = $1`,
      [obBId, reqLiveId, arbUnappliedRes.disposition_id],
    )
  ).rows[0];
  assert.equal(afterArb.ob_status, "cancelled");
  assert.equal(afterArb.recruitment_pause_reason, "class_cancelled");
  assert.equal(afterArb.disposition, "refund_unapplied_transfer");
  assert.equal(afterArb.disp_status, "approved");
  assert.equal(Number(afterArb.approved_refund_vnd), 480000);

  // Also test idempotent replay of Migration #19 backfill after valid Admin reopen & manual disbursement completion:
  // re-running Migration #19 must NOT re-pause the legitimately reopened request (Anh Vo [P2])!
  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query(
      "select public.complete_manual_disbursement('payment_exception', $1::uuid, '20000000-0000-4000-8000-000000000019'::uuid, 'FT-UNAPP-1', $2)",
      [arbUnappliedRes.disposition_id, `${ACTORS.admin}/unapp-proof.png`],
    ),
  );
  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query(
      "select public.reopen_engagement_recruitment($1::uuid, '20000000-0000-4000-8000-000000000010'::uuid, true)",
      [engBId],
    ),
  );
  await db.exec(
    fs.readFileSync(path.join(migrationsDir, "20261207180000_sync_exception_and_pause_states.sql"), "utf8"),
  );
  const reopenedPreserved = (
    await db.query("select status, recruitment_paused_at, recruitment_pause_reason from public.tuition_requests where id = $1", [reqLiveId])
  ).rows[0];
  assert.equal(reopenedPreserved.status, "available");
  assert.equal(reopenedPreserved.recruitment_paused_at, null);
  assert.equal(reopenedPreserved.recruitment_pause_reason, "");

  // Close flow check after re-pausing
  await asRole(db, "service_role", null, () =>
    db.query(
      "update public.tuition_requests set recruitment_paused_at = now(), recruitment_pause_reason = 'class_cancelled' where id = $1",
      [reqLiveId],
    ),
  );
  await asRole(db, "authenticated", ACTORS.learner, () =>
    db.query("select public.close_tuition_request($1::uuid, 'Phụ huynh không còn nhu cầu học nữa')", [reqLiveId]),
  );
  const closedLive = (
    await db.query(
      "select status, closure_reason, recruitment_paused_at, recruitment_pause_reason from public.tuition_requests where id = $1",
      [reqLiveId],
    )
  ).rows[0];
  assert.equal(closedLive.status, "cancelled");
  assert.equal(closedLive.closure_reason, "Phụ huynh không còn nhu cầu học nữa");
  assert.equal(closedLive.recruitment_paused_at, null);
  assert.equal(closedLive.recruitment_pause_reason, "");

  // 6. Duplicate transfer exception keeps obligation 'paid' when resolved with apply_or_close_no_refund, and p_learner_reopen_consent = true reopens!
  const reqDupId = (
    await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query(
        `select public.publish_tuition_request(
          '30000000-0000-4000-8000-000000000001'::uuid,
          '{"title":"Toán 10 Reopen Consent","subject":"Toán","grade":"grade_10","budget":200000,"price_unit":"session","schedule_type":"flexible","sessions_per_week":2,"session_minutes":90,"learning_mode":"online"}'::jsonb,
          '[{"day_of_week":"sunday","start_time":"14:00","end_time":"18:00"}]'::jsonb,
          ''
        ) as id`,
      ),
    )
  ).rows[0].id;
  const appDupId = (
    await asRole(db, "authenticated", ACTORS.tutorA, () =>
      db.query(
        `insert into public.class_applications (request_id, tutor_id, proposed_rate, proposed_rate_unit, note)
         values ($1, $2, 200000, 'session', 'Dup') returning id`,
        [reqDupId, ACTORS.tutorA],
      ),
    )
  ).rows[0].id;
  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query("select public.select_tuition_candidate($1::uuid)", [appDupId]),
  );
  const engDupId = (
    await db.query("select id from public.class_engagements where selected_application_id = $1", [appDupId])
  ).rows[0].id;
  const obDupId = (
    await asRole(db, "authenticated", ACTORS.tutorA, () =>
      db.query(
        "select public.commit_engagement_plan($1::uuid, '30000000-0000-4000-8000-000000000002'::uuid, 'prepaid', 1600000, 480000) as res",
        [engDupId],
      ),
    )
  ).rows[0].res.obligation_id;
  let dupLedId;
  await asRole(db, "service_role", null, async () => {
    await db.query("update public.payment_obligations set status = 'paid' where id = $1", [obDupId]);
    const lr = await db.query(
      `insert into public.payment_ledger (obligation_id, provider_transaction_id, amount_received_vnd, status, exception_reason, bank_completed_at)
       values ($1, 'TX-DUP-KEEP-PAID', 480000, 'exception', 'duplicate', now()) returning id`,
      [obDupId],
    );
    dupLedId = lr.rows[0].id;
  });
  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query(
      `select public.resolve_payment_exception(
        $1::uuid, '30000000-0000-4000-8000-000000000003'::uuid,
        'apply_or_close_no_refund', 'Đóng ngoại lệ trùng lặp và giữ đã thanh toán', 0, false, '', null, true
      )`,
      [dupLedId],
    ),
  );
  const dupAfter = (
    await db.query(
      `select po.status as ob_status, tr.status as req_status, tr.recruitment_paused_at
       from public.payment_obligations po
       join public.tuition_requests tr on tr.id = $2
       where po.id = $1`,
      [obDupId, reqDupId],
    )
  ).rows[0];
  assert.equal(dupAfter.ob_status, "paid");
  assert.equal(dupAfter.req_status, "available");
  assert.equal(dupAfter.recruitment_paused_at, null);

  // 7. accept_late_reinstatement on prepaid_fee clears recruitment_paused_at, sets request 'assigned', and closes pending reserves!
  const reqReinId = (
    await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query(
        `select public.publish_tuition_request(
          '40000000-0000-4000-8000-000000000001'::uuid,
          '{"title":"Toán 10 Late Reinstatement","subject":"Toán","grade":"grade_10","budget":200000,"price_unit":"session","schedule_type":"flexible","sessions_per_week":2,"session_minutes":90,"learning_mode":"online"}'::jsonb,
          '[{"day_of_week":"sunday","start_time":"08:00","end_time":"12:00"}]'::jsonb,
          ''
        ) as id`,
      ),
    )
  ).rows[0].id;
  const appReinAId = (
    await asRole(db, "authenticated", ACTORS.tutorA, () =>
      db.query(
        `insert into public.class_applications (request_id, tutor_id, proposed_rate, proposed_rate_unit, note)
         values ($1, $2, 200000, 'session', 'A') returning id`,
        [reqReinId, ACTORS.tutorA],
      ),
    )
  ).rows[0].id;
  const appReinBId = (
    await asRole(db, "authenticated", ACTORS.tutorB, () =>
      db.query(
        `insert into public.class_applications (request_id, tutor_id, proposed_rate, proposed_rate_unit, note)
         values ($1, $2, 200000, 'session', 'B') returning id`,
        [reqReinId, ACTORS.tutorB],
      ),
    )
  ).rows[0].id;
  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query("select public.select_tuition_candidate($1::uuid)", [appReinAId]),
  );
  const engReinId = (
    await db.query("select id from public.class_engagements where selected_application_id = $1", [appReinAId])
  ).rows[0].id;
  const obReinId = (
    await asRole(db, "authenticated", ACTORS.tutorA, () =>
      db.query(
        "select public.commit_engagement_plan($1::uuid, '40000000-0000-4000-8000-000000000002'::uuid, 'prepaid', 1600000, 480000) as res",
        [engReinId],
      ),
    )
  ).rows[0].res.obligation_id;
  await asRole(db, "service_role", null, async () => {
    await db.query("update public.payment_obligations set status = 'exception' where id = $1", [obReinId]);
    await db.query("update public.class_engagements set status = 'disputed' where id = $1", [engReinId]);
    await db.query(
      "update public.tuition_requests set recruitment_paused_at = now(), recruitment_pause_reason = 'class_cancelled' where id = $1",
      [reqReinId],
    );
  });
  const tktReinId = (
    await asRole(db, "authenticated", ACTORS.tutorA, () =>
      db.query(
        "select public.submit_support_ticket($1::uuid, '40000000-0000-4000-8000-000000000003'::uuid, 'payment', 'Xin phục hồi chuyển khoản trễ', array[]::text[]) as res",
        [engReinId],
      ),
    )
  ).rows[0].res.ticket_id;

  // Negative assertion: approve_unapplied_payment_refund rejects when no 'exception' payment_ledger row exists
  await assert.rejects(
    asRole(db, "authenticated", ACTORS.admin, () =>
      db.query(
        `select public.record_arbitration_decision(
          $1::uuid, '40000000-0000-4000-8000-000000000099'::uuid,
          'approve_unapplied_payment_refund', 'Thử hoàn khi chưa có ledger ngoại lệ',
          null, null, 100000, false, false, '', null
        )`,
        [tktReinId],
      ),
    ),
    /ngoại lệ/i,
  );

  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query(
      `select public.record_arbitration_decision(
        $1::uuid, '40000000-0000-4000-8000-000000000004'::uuid,
        'accept_late_reinstatement', 'Người học đồng ý phục hồi lớp trả trước',
        null, null, 0, false, true, '', null
      )`,
      [tktReinId],
    ),
  );
  const afterRein = (
    await db.query(
      `select tr.status as req_status, tr.recruitment_paused_at, tr.recruitment_pause_reason,
              ce.status as ce_status, ca.status as reserve_status
       from public.tuition_requests tr
       join public.class_engagements ce on ce.id = $2
       join public.class_applications ca on ca.id = $3
       where tr.id = $1`,
      [reqReinId, engReinId, appReinBId],
    )
  ).rows[0];
  assert.equal(afterRein.req_status, "assigned");
  assert.equal(afterRein.recruitment_paused_at, null);
  assert.equal(afterRein.recruitment_pause_reason, "");
  assert.equal(afterRein.ce_status, "assigned");
  assert.equal(afterRein.reserve_status, "closed_unselected");

  // 8. Regression (Anh Vo [P2] #1): resolve_payment_exception(..., p_learner_reopen_consent = true)
  //    on an unpaused 'available' request MUST record 'recruitment_reopened' so re-running #19 keeps it open!
  const reqConsentId = (
    await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query(
        `select public.publish_tuition_request(
          '50000000-0000-4000-8000-000000000001'::uuid,
          '{"title":"Toán 10 Resolve Reopen Consent","subject":"Toán","grade":"grade_10","budget":200000,"price_unit":"session","schedule_type":"flexible","sessions_per_week":2,"session_minutes":90,"learning_mode":"online"}'::jsonb,
          '[{"day_of_week":"sunday","start_time":"08:00","end_time":"12:00"}]'::jsonb,
          ''
        ) as id`,
      ),
    )
  ).rows[0].id;
  const appConsentId = (
    await asRole(db, "authenticated", ACTORS.tutorA, () =>
      db.query(
        `insert into public.class_applications (request_id, tutor_id, proposed_rate, proposed_rate_unit, note)
         values ($1, $2, 200000, 'session', 'A') returning id`,
        [reqConsentId, ACTORS.tutorA],
      ),
    )
  ).rows[0].id;
  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query("select public.select_tuition_candidate($1::uuid)", [appConsentId]),
  );
  const engConsentId = (
    await db.query("select id from public.class_engagements where selected_application_id = $1", [appConsentId])
  ).rows[0].id;
  const obConsentId = (
    await asRole(db, "authenticated", ACTORS.tutorA, () =>
      db.query(
        "select public.commit_engagement_plan($1::uuid, '50000000-0000-4000-8000-000000000002'::uuid, 'prepaid', 1600000, 480000) as res",
        [engConsentId],
      ),
    )
  ).rows[0].res.obligation_id;
  let ledConsentId;
  await asRole(db, "service_role", null, async () => {
    const lr = await db.query(
      `insert into public.payment_ledger (obligation_id, provider_transaction_id, amount_received_vnd, status, exception_reason, bank_completed_at)
       values ($1, 'TX-CONSENT-REOPEN', 480000, 'exception', 'late', now()) returning id`,
      [obConsentId],
    );
    ledConsentId = lr.rows[0].id;
    await db.query("update public.payment_obligations set status = 'exception' where id = $1", [obConsentId]);
    await db.query("update public.class_engagements set status = 'disputed' where id = $1", [engConsentId]);
  });

  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query(
      `select public.resolve_payment_exception(
        $1::uuid, '50000000-0000-4000-8000-000000000003'::uuid,
        'refund_unapplied_transfer', 'Hoàn tiền và mở tuyển lại ngay theo đồng ý người học',
        480000, false, '', null, true
      )`,
      [ledConsentId],
    ),
  );
  const reopenEvents = (
    await db.query(
      `select tre.created_at, ped.created_at as ped_created_at
       from public.tuition_request_events tre
       join public.payment_exception_dispositions ped on ped.ledger_id = $2
       where tre.request_id = $1 and tre.event_type = 'recruitment_reopened'`,
      [reqConsentId, ledConsentId],
    )
  ).rows;
  assert.equal(reopenEvents.length, 1, "resolve_payment_exception with p_learner_reopen_consent = true MUST insert recruitment_reopened");
  assert.ok(new Date(reopenEvents[0].created_at).getTime() >= new Date(reopenEvents[0].ped_created_at).getTime());

  // Re-run Migration #19 and confirm reqConsentId stays 'available' and unpaused
  await db.exec(
    fs.readFileSync(path.join(migrationsDir, "20261207180000_sync_exception_and_pause_states.sql"), "utf8"),
  );
  const consentReqAfterReplay = (
    await db.query("select status, recruitment_paused_at, recruitment_pause_reason from public.tuition_requests where id = $1", [reqConsentId])
  ).rows[0];
  assert.equal(consentReqAfterReplay.status, "available");
  assert.equal(consentReqAfterReplay.recruitment_paused_at, null);
  assert.equal(consentReqAfterReplay.recruitment_pause_reason, "");

  // 9. Regression (Anh Vo [P2] #2): Multi-ledger engagement where newest exception ledger is already 'completed'
  //    and an older exception ledger is unhandled -> approve_unapplied_payment_refund selects or targets the older ledger!
  const reqMultiId = (
    await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query(
        `select public.publish_tuition_request(
          '60000000-0000-4000-8000-000000000001'::uuid,
          '{"title":"Toán 10 Multi Exception Ledger","subject":"Toán","grade":"grade_10","budget":200000,"price_unit":"session","schedule_type":"flexible","sessions_per_week":2,"session_minutes":90,"learning_mode":"online"}'::jsonb,
          '[{"day_of_week":"sunday","start_time":"14:00","end_time":"18:00"}]'::jsonb,
          ''
        ) as id`,
      ),
    )
  ).rows[0].id;
  const appMultiId = (
    await asRole(db, "authenticated", ACTORS.tutorB, () =>
      db.query(
        `insert into public.class_applications (request_id, tutor_id, proposed_rate, proposed_rate_unit, note)
         values ($1, $2, 200000, 'session', 'B') returning id`,
        [reqMultiId, ACTORS.tutorB],
      ),
    )
  ).rows[0].id;
  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query("select public.select_tuition_candidate($1::uuid)", [appMultiId]),
  );
  const engMultiId = (
    await db.query("select id from public.class_engagements where selected_application_id = $1", [appMultiId])
  ).rows[0].id;
  const obMultiId = (
    await asRole(db, "authenticated", ACTORS.tutorB, () =>
      db.query(
        "select public.commit_engagement_plan($1::uuid, '60000000-0000-4000-8000-000000000002'::uuid, 'prepaid', 1600000, 480000) as res",
        [engMultiId],
      ),
    )
  ).rows[0].res.obligation_id;
  let ledOldId;
  let ledNewId;
  await asRole(db, "service_role", null, async () => {
    const r1 = await db.query(
      `insert into public.payment_ledger (obligation_id, provider_transaction_id, amount_received_vnd, status, exception_reason, bank_completed_at, created_at)
       values ($1, 'TX-MULTI-OLD', 480000, 'exception', 'late', now() - interval '2 hours', now() - interval '2 hours') returning id`,
      [obMultiId],
    );
    ledOldId = r1.rows[0].id;
    const r2 = await db.query(
      `insert into public.payment_ledger (obligation_id, provider_transaction_id, amount_received_vnd, status, exception_reason, bank_completed_at, created_at)
       values ($1, 'TX-MULTI-NEW', 480000, 'exception', 'duplicate', now() - interval '1 hour', now() - interval '1 hour') returning id`,
      [obMultiId],
    );
    ledNewId = r2.rows[0].id;
    await db.query("update public.payment_obligations set status = 'exception' where id = $1", [obMultiId]);
  });

  // Resolve and complete the NEWER ledger first
  const dispNewRes = (
    await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query(
        `select public.resolve_payment_exception(
          $1::uuid, '60000000-0000-4000-8000-000000000003'::uuid,
          'refund_unapplied_transfer', 'Hoàn khoản mới trước', 480000, false, '', null, false
        ) as res`,
        [ledNewId],
      ),
    )
  ).rows[0].res;
  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query(
      "select public.complete_manual_disbursement('payment_exception', $1::uuid, '60000000-0000-4000-8000-000000000004'::uuid, 'FT-MULTI-NEW', $2)",
      [dispNewRes.disposition_id, `${ACTORS.admin}/multi-new.png`],
    ),
  );

  // Tutor opens a support ticket to refund the remaining OLDER exception ledger
  const tktMultiId = (
    await asRole(db, "authenticated", ACTORS.tutorB, () =>
      db.query(
        "select public.submit_support_ticket($1::uuid, '60000000-0000-4000-8000-000000000005'::uuid, 'payment', 'Hoàn khoản chuyển cũ còn lại', array[]::text[]) as res",
        [engMultiId],
      ),
    )
  ).rows[0].res.ticket_id;

  // Explicit completed ledger MUST still reject
  await assert.rejects(
    asRole(db, "authenticated", ACTORS.admin, () =>
      db.query(
        `select public.record_arbitration_decision(
          $1::uuid, '60000000-0000-4000-8000-000000000006'::uuid,
          'approve_unapplied_payment_refund', 'Thử chọn nhầm khoản đã hoàn',
          null, null, 480000, false, false, '', null, $2::uuid
        )`,
        [tktMultiId, ledNewId],
      ),
    ),
    /hoàn tất chuyển hoàn/i,
  );

  // Omitting p_ledger_id (null) MUST skip completed ledNewId and approve ledOldId cleanly!
  const multiArbRes = (
    await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query(
        `select public.record_arbitration_decision(
          $1::uuid, '60000000-0000-4000-8000-000000000007'::uuid,
          'approve_unapplied_payment_refund', 'Hoàn khoản chuyển cũ chưa xử lý',
          null, null, 480000, false, false, '', null, null
        ) as res`,
        [tktMultiId],
      ),
    )
  ).rows[0].res;
  assert.ok(multiArbRes.disposition_id);
  const oldDispRow = (
    await db.query("select ledger_id, status, approved_refund_vnd from public.payment_exception_dispositions where id = $1", [
      multiArbRes.disposition_id,
    ])
  ).rows[0];
  assert.equal(oldDispRow.ledger_id, ledOldId);
  assert.equal(oldDispRow.status, "approved");
  assert.equal(Number(oldDispRow.approved_refund_vnd), 480000);
});
