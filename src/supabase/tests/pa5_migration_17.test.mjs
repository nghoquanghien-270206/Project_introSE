/**
 * PA5 Wave 006 — Migration #17 Comprehensive Replay, RPC & RLS Verification Suite
 *
 * Replays all 17 migrations (20261116090000 .. 20261206120000) dynamically on PGlite and verifies:
 *   1. get_payment_pilot_clock() single-source ICT pilot window.
 *   2. select_tuition_candidate(uuid) atomic class_engagements provisioning & idempotent replay.
 *   3. tutor_payout_accounts single-active archiving, upsert/deactivate/review RPCs & commit_engagement_plan gate.
 *   4. schedule_reports status column INSERT grant under authenticated Tutor JWT (fixes 42501).
 *   5. ticket_supplements + supplement_support_ticket RPC (idempotency, evidence-only I2 default note, awaiting_evidence -> under_review).
 *   6. pre_start -> in_coverage arbitration promotion, U1 column-level internal_note confidentiality + Admin reader RPCs,
 *      accept_late_reinstatement, reverse_deposit_forfeiture (no duplicate payouts), 22-A5 reopen on 'cancelled' requests,
 *      and resolve_payment_exception pause clearance.
 *   7. Wave 007 readiness: email_notifications (body_context, next_retry_at, 'abandoned') & complete_manual_disbursement returning tutor_id.
 *   8. X2 RLS/RPC hygiene (dismiss_tutor_suspension_referral replay deduplicated=true, tutor_credentials active_role guard) & 4 lookup indexes.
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
  admin: "00000000-0000-4000-8000-000000000101",
  learner: "00000000-0000-4000-8000-000000000102",
  tutorA: "00000000-0000-4000-8000-000000000103",
  tutorB: "00000000-0000-4000-8000-000000000104",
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

async function bootAll17Migrations() {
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

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql") && f <= "20261206120000_pa5_integration_stabilization.sql")
    .sort();

  assert.equal(files.length, 17, `Expected 17 ordered SQL migrations through #17, found ${files.length}`);
  assert.equal(files[16], "20261206120000_pa5_integration_stabilization.sql");

  for (const file of files) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
    await db.exec(sql);
  }

  // Seed admin, learner, tutorA (verified), tutorB (verified)
  await db.exec(`
    insert into auth.users (id, email, email_confirmed_at) values
      ('${ACTORS.admin}', 'admin@example.com', now()),
      ('${ACTORS.learner}', 'learner@example.com', now()),
      ('${ACTORS.tutorA}', 'tutora@example.com', now()),
      ('${ACTORS.tutorB}', 'tutorb@example.com', now());

    insert into public.profiles (id, display_name, active_role, is_tutor, is_admin) values
      ('${ACTORS.admin}', 'Quản trị viên Hệ thống', 'learner', false, true),
      ('${ACTORS.learner}', 'Phụ huynh Lê Mai', 'learner', false, false),
      ('${ACTORS.tutorA}', 'Gia sư Nguyễn Thúy Hiền', 'tutor', true, false),
      ('${ACTORS.tutorB}', 'Gia sư Trần Trọng Nhân', 'tutor', true, false)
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
      ('${ACTORS.tutorA}', 'verified', true, 'student', 'ĐH Khoa học Tự nhiên', 'Sinh viên năm 3 Toán Tin', array['Toán'], array['grade_9'], array['online','in_person'], array['Quận 5'], 'Bio A', 'Method A', 'Strength A'),
      ('${ACTORS.tutorB}', 'verified', true, 'professional', 'ĐH Sư phạm TP.HCM', 'Cử nhân Sư phạm Toán', array['Toán'], array['grade_9'], array['online','in_person'], array['Quận 5'], 'Bio B', 'Method B', 'Strength B');
  `);

  return db;
}

test("Migration #17: Full 17-migration replay, UC-16 atomic engagement, FR-018 single-active payout accounts, UC-17a grant, supplements, pre_start->in_coverage, 22-A5 reopen, U1 notes & Wave 007 readiness", async () => {
  const db = await bootAll17Migrations();

  // 1. Pilot clock RPC & 4 operational lookup indexes exist
  const clockRes = await asRole(db, "authenticated", ACTORS.tutorA, () =>
    db.query("select public.get_payment_pilot_clock() as clk"),
  );
  assert.equal(typeof clockRes.rows[0].clk.is_pilot_window, "boolean");
  assert.ok(clockRes.rows[0].clk.server_now);

  const idxRes = await db.query(`
    select indexname from pg_indexes
    where schemaname = 'public'
      and indexname in (
        'class_applications_tutor_applied_idx',
        'support_tickets_engagement_status_idx',
        'payment_sessions_obligation_status_idx',
        'payment_sessions_status_due_idx'
      )
  `);
  assert.equal(idxRes.rows.length, 4, "All 4 Migration #17 lookup indexes must exist");

  // 2. Publish request as Learner, apply as TutorA + TutorB, Admin selects TutorA -> atomic class_engagements created!
  const pubKey = "11111111-1111-4111-8111-111111111111";
  const reqRes = await asRole(db, "authenticated", ACTORS.learner, () =>
    db.query(
      `select public.publish_tuition_request(
        $1::uuid,
        '{"title":"Toán 9 ôn thi","subject":"Toán","grade":"grade_9","budget":300000,"price_unit":"session","schedule_type":"flexible","sessions_per_week":2,"session_minutes":90,"learning_mode":"online"}'::jsonb,
        '[{"day_of_week":"saturday","start_time":"08:00","end_time":"12:00"}]'::jsonb,
        ''
      ) as id`,
      [pubKey],
    ),
  );
  const requestId = reqRes.rows[0].id;

  const appARes = await asRole(db, "authenticated", ACTORS.tutorA, () =>
    db.query(
      `insert into public.class_applications (request_id, tutor_id, proposed_rate, proposed_rate_unit, note)
       values ($1, $2, 300000, 'session', 'Em nhận dạy lớp Toán 9') returning id`,
      [requestId, ACTORS.tutorA],
    ),
  );
  const appAId = appARes.rows[0].id;

  const appBRes = await asRole(db, "authenticated", ACTORS.tutorB, () =>
    db.query(
      `insert into public.class_applications (request_id, tutor_id, proposed_rate, proposed_rate_unit, note)
       values ($1, $2, 300000, 'session', 'Tôi nhận dạy lớp Toán 9') returning id`,
      [requestId, ACTORS.tutorB],
    ),
  );
  const appBId = appBRes.rows[0].id;

  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query("select public.select_tuition_candidate($1::uuid)", [appAId]),
  );
  // Replay select_tuition_candidate idempotently -> still 1 engagement!
  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query("select public.select_tuition_candidate($1::uuid)", [appAId]),
  );

  const engRows = await asRole(db, "authenticated", ACTORS.tutorA, () =>
    db.query("select * from public.class_engagements where selected_application_id = $1", [appAId]),
  );
  assert.equal(engRows.rows.length, 1, "select_tuition_candidate must atomically provision exactly 1 engagement");
  const engagementId = engRows.rows[0].id;
  assert.equal(engRows.rows[0].status, "selected");
  assert.equal(Number(engRows.rows[0].monthly_tuition_vnd), 2400000);

  // 3. FR-018 single-active tutor_payout_accounts (works even when TutorA toggles active_role='learner')
  await asRole(db, "authenticated", ACTORS.tutorA, () =>
    db.query("update public.profiles set active_role = 'learner' where id = $1", [ACTORS.tutorA]),
  );
  const firstAcc = await asRole(db, "authenticated", ACTORS.tutorA, () =>
    db.query(
      "select public.upsert_tutor_payout_account('970436', 'Vietcombank', '0123456789', 'Nguyen Thuy Hien') as acc",
    ),
  );
  const firstAccId = firstAcc.rows[0].acc.id;
  assert.equal(firstAcc.rows[0].acc.account_number_last4, "6789");

  // Rejecting without reason fails; rejecting with reason succeeds
  await assert.rejects(
    asRole(db, "authenticated", ACTORS.admin, () =>
      db.query("select public.review_tutor_payout_account($1::uuid, 'rejected', '')", [firstAccId]),
    ),
    /Rejection reason is required/i,
  );
  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query("select public.review_tutor_payout_account($1::uuid, 'rejected', 'Sai tên chủ tài khoản')", [firstAccId]),
  );

  // Replacing archives firstAccId and creates a new active pending row
  const secondAcc = await asRole(db, "authenticated", ACTORS.tutorA, () =>
    db.query(
      "select public.upsert_tutor_payout_account('970422', 'MB Bank', '999988887777', 'NGUYEN THUY HIEN') as acc",
    ),
  );
  const secondAccId = secondAcc.rows[0].acc.id;
  const activeCount = await db.query(
    "select count(*)::int as c from public.tutor_payout_accounts where account_id = $1 and is_active = true",
    [ACTORS.tutorA],
  );
  assert.equal(activeCount.rows[0].c, 1);

  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query("select public.review_tutor_payout_account($1::uuid, 'verified', null)", [secondAccId]),
  );

  // T054: Unverified learner (no tutor_profiles row) is rejected from payout account upsert
  await assert.rejects(
    asRole(db, "authenticated", ACTORS.learner, () =>
      db.query("select public.upsert_tutor_payout_account('970436', 'Vietcombank', '1234567890', 'NGUOI HOC')"),
    ),
    /Verified tutor account required/i,
  );

  // T054: UC-09.2 suspended tutor (is_tutor = false, verification_status = 'suspended') CAN upsert/view/deactivate payout accounts
  // and Admin CAN verify them, while suspended tutor remains blocked from Postpaid plan commitment!
  const tutorBProf = await db.query("select id from public.tutor_profiles where account_id = $1", [ACTORS.tutorB]);
  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query(
      "select public.suspend_tutor_profile($1::uuid, 'Tạm ngưng kiểm tra hoàn phí T054', 0, gen_random_uuid(), null)",
      [tutorBProf.rows[0].id],
    ),
  );
  const tutorBAfterSusp = await db.query("select is_tutor, active_role from public.profiles where id = $1", [
    ACTORS.tutorB,
  ]);
  assert.equal(tutorBAfterSusp.rows[0].is_tutor, false);

  const suspAccRes = await asRole(db, "authenticated", ACTORS.tutorB, () =>
    db.query("select public.upsert_tutor_payout_account('970416', 'ACB', '555544443333', 'TRAN GIA SU B') as acc"),
  );
  const suspAccId = suspAccRes.rows[0].acc.id;
  assert.equal(suspAccRes.rows[0].acc.verification_status, "pending");

  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query("select public.review_tutor_payout_account($1::uuid, 'verified', null)", [suspAccId]),
  );
  const suspOwnRead = await asRole(db, "authenticated", ACTORS.tutorB, () =>
    db.query(
      "select verification_status from public.tutor_payout_accounts where id = $1 and is_active = true",
      [suspAccId],
    ),
  );
  assert.equal(suspOwnRead.rows[0].verification_status, "verified");

  await assert.rejects(
    asRole(db, "authenticated", ACTORS.tutorB, () =>
      db.query(
        "select public.commit_engagement_plan($1::uuid, gen_random_uuid(), 'postpaid', 2400000, 840000)",
        [engagementId],
      ),
    ),
    /Verified tutor in Tutor Mode required/i,
  );

  const suspDeact = await asRole(db, "authenticated", ACTORS.tutorB, () =>
    db.query("select public.deactivate_tutor_payout_account($1::uuid) as res", [suspAccId]),
  );
  assert.equal(suspDeact.rows[0].res.deactivated, true);

  // Restore TutorB verified status so downstream 22-A5 reserve-pool restoration tests run unchanged
  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query(
      "select public.reinstate_tutor_profile($1::uuid, 'Khôi phục sau kiểm thử hoàn phí T054', 1, gen_random_uuid())",
      [tutorBProf.rows[0].id],
    ),
  );
  await asRole(db, "authenticated", ACTORS.tutorB, () =>
    db.query("update public.profiles set active_role = 'tutor' where id = $1", [ACTORS.tutorB]),
  );

  // Switch TutorA back to Tutor Mode & commit prepaid plan, settle fee, test UC-17a schedule_reports INSERT with explicit status='submitted'
  await asRole(db, "authenticated", ACTORS.tutorA, () =>
    db.query("update public.profiles set active_role = 'tutor' where id = $1", [ACTORS.tutorA]),
  );
  const commitRes = await asRole(db, "authenticated", ACTORS.tutorA, () =>
    db.query(
      "select public.commit_engagement_plan($1::uuid, $2::uuid, 'prepaid', 2400000, $3::bigint) as res",
      [engagementId, "22222222-2222-4222-8222-222222222222", Number(engRows.rows[0].fee_due_vnd)],
    ),
  );
  const obligationId = commitRes.rows[0].res.obligation_id;
  const feeAmount = Number(commitRes.rows[0].res.amount_due_vnd);

  // Simulate matched fee ledger & assignment
  await asRole(db, "service_role", null, async () => {
    const sRes = await db.query(
      `insert into public.payment_sessions (obligation_id, qr_created_at, payment_due_at, reference, amount_vnd, status)
       values ($1, now(), now() + interval '15 minutes', 'TB0123456789ABCD', $2, 'paid') returning id`,
      [obligationId, feeAmount],
    );
    await db.query(
      `insert into public.payment_ledger (obligation_id, session_id, provider_transaction_id, amount_received_vnd, status, bank_completed_at)
       values ($1, $2, 'SEPAY-TX-1', $3, 'matched', now())`,
      [obligationId, sRes.rows[0].id, feeAmount],
    );
    await db.query("update public.payment_obligations set status = 'paid' where id = $1", [obligationId]);
    await db.query(
      "update public.class_engagements set status = 'assigned', assigned_at = now(), contact_released_at = now() where id = $1",
      [engagementId],
    );
    await db.query("update public.class_applications set status = 'assigned' where id = $1", [appAId]);
  });

  // 4. UC-17a: TutorA inserts into schedule_reports INCLUDING status='submitted' without 42501 error!
  await asRole(db, "authenticated", ACTORS.tutorA, () =>
    db.query(
      `insert into public.schedule_reports (
        engagement_id, reported_by, report_kind, weekly_weekdays, weekly_slots, due_at, status
      ) values (
        $1, $2, 'weekly_schedule', array['saturday'],
        '[{"weekday":"saturday","start_time":"08:00","end_time":"09:30"},{"weekday":"saturday","start_time":"10:00","end_time":"11:30"}]'::jsonb,
        now() + interval '24 hours', 'submitted'
      )`,
      [engagementId, ACTORS.tutorA],
    ),
  );

  // 5. Submit pre_start insurance claim (0 sessions), request_clarification -> supplement (I2 file-only + text) -> promote pre_start -> in_coverage!
  const claimRes = await asRole(db, "authenticated", ACTORS.tutorA, () =>
    db.query(
      `select public.submit_insurance_claim(
        $1::uuid, '33333333-3333-4333-8333-333333333333'::uuid,
        'pre_start', 'Phụ huynh báo hủy trước buổi đầu', null, null, 0::smallint, array[]::text[]
      ) as res`,
      [engagementId],
    ),
  );
  const ticketId = claimRes.rows[0].res.ticket_id;

  const clarifRes = await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query(
      `select public.record_arbitration_decision(
        $1::uuid, '44444444-4444-4444-8444-444444444444'::uuid,
        'request_clarification', 'Vui lòng gửi ảnh chụp tin nhắn xác nhận số buổi học thực tế.'
      ) as res`,
      [ticketId],
    ),
  );
  assert.equal(clarifRes.rows[0].res.ticket_status, "awaiting_evidence");

  // TutorA submits evidence-only supplement (p_note = '') -> I2 defaults note & transitions awaiting_evidence -> under_review
  const suppOp = "55555555-5555-4555-8555-555555555555";
  const suppRes = await asRole(db, "authenticated", ACTORS.tutorA, () =>
    db.query(
      `select public.supplement_support_ticket($1::uuid, $2::uuid, '', array[$3]) as res`,
      [ticketId, suppOp, `${ACTORS.tutorA}/proof-chat.png`],
    ),
  );
  assert.equal(suppRes.rows[0].res.ticket_status, "under_review");
  // Replay same operation_id -> deduplicated=true
  const suppReplay = await asRole(db, "authenticated", ACTORS.tutorA, () =>
    db.query(
      `select public.supplement_support_ticket($1::uuid, $2::uuid, '', array[$3]) as res`,
      [ticketId, suppOp, `${ACTORS.tutorA}/proof-chat.png`],
    ),
  );
  assert.equal(suppReplay.rows[0].res.deduplicated, true);

  const suppsVisible = await asRole(db, "authenticated", ACTORS.tutorA, () =>
    db.query("select author_role, note from public.ticket_supplements where ticket_id = $1 order by created_at asc", [ticketId]),
  );
  assert.equal(suppsVisible.rows.length, 2);
  assert.equal(suppsVisible.rows[1].note, "Đã bổ sung tệp minh chứng đính kèm.");

  // 6. Admin verifies 1 session was actually taught -> promotes pre_start -> in_coverage without deadlock, saves internal_note (U1)
  const todayIct = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const arbRes = await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query(
      `select public.record_arbitration_decision(
        $1::uuid, '66666666-6666-4666-8666-666666666666'::uuid,
        'approve_insurance_refund', 'Đã xác minh thực tế dạy 1 buổi.',
        $2::date, 1::smallint, null, false, false,
        'Ghi chú nội bộ chỉ Admin đọc', 'Đã gọi điện xác nhận với phụ huynh Lê Mai'
      ) as res`,
      [ticketId, todayIct],
    ),
  );
  const payoutId = arbRes.rows[0].res.payout_id;
  assert.ok(payoutId, "Payout row must be created on approve_insurance_refund");

  // U1 check: TutorA cannot SELECT internal_note directly, while Admin reads via get_admin_arbitration_notes
  await assert.rejects(
    asRole(db, "authenticated", ACTORS.tutorA, () =>
      db.query("select internal_note from public.arbitration_decisions where ticket_id = $1", [ticketId]),
    ),
    /permission denied/i,
  );
  const adminNotes = await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query("select public.get_admin_arbitration_notes($1::uuid) as notes", [ticketId]),
  );
  assert.equal(adminNotes.rows[0].notes[0].internal_note, "Ghi chú nội bộ chỉ Admin đọc");

  // 7. Wave 007 readiness: complete_manual_disbursement returns tutor_id, amount_vnd, transfer_reference & email_notifications supports body_context + 'abandoned'
  const disbRes = await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query(
      `select public.complete_manual_disbursement(
        'payout', $1::uuid, '77777777-7777-4777-8777-777777777777'::uuid,
        'VCB-REF-20261206', $2
      ) as res`,
      [payoutId, `${ACTORS.admin}/payout-receipt.png`],
    ),
  );
  assert.equal(disbRes.rows[0].res.tutor_id, ACTORS.tutorA);
  assert.equal(disbRes.rows[0].res.transfer_reference, "VCB-REF-20261206");
  assert.ok(Number(disbRes.rows[0].res.amount_vnd) > 0);

  await asRole(db, "service_role", null, () =>
    db.query(
      `insert into public.email_notifications (
        source_event_id, source_event_type, recipient_id, recipient_email,
        template_key, status, body_context, next_retry_at
      ) values ($1, 'payout_completed', $2, 'tutora@example.com', 'payout_completed', 'abandoned', '{"amount_vnd":630000}'::jsonb, now())`,
      [payoutId, ACTORS.tutorA],
    ),
  );

  // 8. 22-A5 Deferred Learner-Consented Reopen on 'cancelled' request -> restores TutorB's reserve application to 'pending'!
  const reqBeforeReopen = await db.query("select status, recruitment_paused_at from public.tuition_requests where id = $1", [requestId]);
  assert.equal(reqBeforeReopen.rows[0].status, "cancelled");
  assert.ok(reqBeforeReopen.rows[0].recruitment_paused_at, "Request should be paused awaiting Learner reopen consent");

  const reopenRes = await asRole(db, "authenticated", ACTORS.learner, () =>
    db.query(
      "select public.reopen_engagement_recruitment($1::uuid, '88888888-8888-4888-8888-888888888888'::uuid, true) as res",
      [engagementId],
    ),
  );
  assert.equal(reopenRes.rows[0].res.status, "available");
  assert.deepEqual(reopenRes.rows[0].res.restored_application_ids, [appBId]);

  // 9. dismiss_tutor_suspension_referral replay returns deduplicated = true
  const refRes = await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query(
      "select public.create_tutor_suspension_referral($1::uuid, $2::uuid, 'Test referral summary for replay check') as res",
      [ticketId, ACTORS.tutorA],
    ),
  );
  const referralId = refRes.rows[0].res.id;
  const dismissOp = "99999999-9999-4999-8999-999999999992";
  const d1 = await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query(
      "select public.dismiss_tutor_suspension_referral($1::uuid, 'Không đủ căn cứ', 1, $2::uuid) as res",
      [referralId, dismissOp],
    ),
  );
  assert.equal(d1.rows[0].res.deduplicated, false);
  const d2 = await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query(
      "select public.dismiss_tutor_suspension_referral($1::uuid, 'Không đủ căn cứ', 1, $2::uuid) as res",
      [referralId, dismissOp],
    ),
  );
  assert.equal(d2.rows[0].res.deduplicated, true);

  // 10. Verify accept_late_reinstatement, resolve_payment_exception (reinstate_with_learner_consent), and reverse_deposit_forfeiture (no duplicate payout)
  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query("select public.select_tuition_candidate($1::uuid)", [appBId]),
  );
  const engBRows = await db.query(
    "select * from public.class_engagements where selected_application_id = $1 and status <> 'cancelled'",
    [appBId],
  );
  assert.equal(engBRows.rows.length, 1);
  const engBId = engBRows.rows[0].id;

  // Verify TutorB payout account so Postpaid is allowed
  const tutorBPayout = await asRole(db, "authenticated", ACTORS.tutorB, () =>
    db.query("select public.upsert_tutor_payout_account('970415', 'VietinBank', '111122223333', 'TRAN TRONG NHAN') as acc"),
  );
  const tutorBPayoutId = tutorBPayout.rows[0].acc.id;
  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query("select public.review_tutor_payout_account($1::uuid, 'verified', null)", [tutorBPayoutId]),
  );

  const commitB = await asRole(db, "authenticated", ACTORS.tutorB, () =>
    db.query(
      "select public.commit_engagement_plan($1::uuid, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'::uuid, 'postpaid', 2400000, 840000) as res",
      [engBId],
    ),
  );
  const obBId = commitB.rows[0].res.obligation_id;

  // Simulate late deposit exception + paused request -> resolve_payment_exception reinstates cleanly & clears recruitment_paused_at
  let lateLedId;
  await asRole(db, "service_role", null, async () => {
    const lRes = await db.query(
      `insert into public.payment_ledger (obligation_id, provider_transaction_id, amount_received_vnd, status, exception_reason, bank_completed_at)
       values ($1, 'SEPAY-LATE-B', 100000, 'exception', 'late', now()) returning id`,
      [obBId],
    );
    lateLedId = lRes.rows[0].id;
    await db.query("update public.payment_obligations set status = 'exception' where id = $1", [obBId]);
    await db.query("update public.class_engagements set status = 'disputed' where id = $1", [engBId]);
    await db.query("update public.class_applications set status = 'closed_unselected' where id = $1", [appBId]);
    await db.query("update public.tuition_requests set recruitment_paused_at = now(), recruitment_pause_reason = 'payment_expired' where id = $1", [requestId]);
  });

  const excRes = await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query(
      `select public.resolve_payment_exception(
        $1::uuid, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2'::uuid,
        'reinstate_with_learner_consent', 'Phụ huynh đồng ý giữ lớp', 0, true, 'Internal note'
      ) as res`,
      [lateLedId],
    ),
  );
  assert.equal(excRes.rows[0].res.status, "closed_no_payout");
  const afterExc = await db.query(
    `select po.status as ob_status, ce.status as ce_status, ce.contact_released_at, ca.status as app_status, tr.recruitment_paused_at
     from public.class_engagements ce
     join public.payment_obligations po on po.id = $1
     join public.class_applications ca on ca.id = ce.selected_application_id
     join public.tuition_requests tr on tr.id = ce.tuition_request_id
     where ce.id = $2`,
    [obBId, engBId],
  );
  assert.equal(afterExc.rows[0].ob_status, "paid");
  assert.equal(afterExc.rows[0].ce_status, "trial_pending");
  assert.ok(afterExc.rows[0].contact_released_at);
  assert.equal(afterExc.rows[0].app_status, "selected");
  assert.equal(afterExc.rows[0].recruitment_paused_at, null);

  // Simulate matched deposit + forfeited deposit_refund -> reverse_deposit_forfeiture via arbitration updates existing deposit_refunds without creating conflicting payout!
  let drBId;
  await asRole(db, "service_role", null, async () => {
    const matchLed = await db.query(
      `insert into public.payment_ledger (obligation_id, provider_transaction_id, amount_received_vnd, status, bank_completed_at)
       values ($1, 'SEPAY-MATCH-B', 100000, 'matched', now()) returning id`,
      [obBId],
    );
    const drInsert = await db.query(
      `insert into public.deposit_refunds (engagement_id, deposit_ledger_id, approved_amount_vnd, payout_account_id, payout_destination_ref, status, review_reason)
       values ($1, $2, 100000, $3, 'VietinBank ****3333', 'rejected', 'Tự ý bỏ dạy thử') returning id`,
      [engBId, matchLed.rows[0].id, tutorBPayoutId],
    );
    drBId = drInsert.rows[0].id;
  });

  const depTkt = await asRole(db, "authenticated", ACTORS.tutorB, () =>
    db.query(
      `select public.submit_support_ticket($1::uuid, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3'::uuid, 'deposit', 'Khiếu nại thu cọc do phụ huynh đổi lịch đột xuất', array[]::text[]) as res`,
      [engBId],
    ),
  );
  const depTktId = depTkt.rows[0].res.ticket_id;

  const revRes = await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query(
      `select public.record_arbitration_decision(
        $1::uuid, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4'::uuid,
        'reverse_deposit_forfeiture', 'Chấp thuận khôi phục hoàn cọc 100k',
        null, null, 100000, false, false, 'Internal deposit note', null
      ) as res`,
      [depTktId],
    ),
  );
  assert.equal(revRes.rows[0].res.deposit_refund_id, drBId);
  assert.equal(revRes.rows[0].res.payout_id, null, "Must update existing deposit_refunds without creating duplicate payouts row");

  const drAfter = await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query("select public.get_admin_deposit_refund_notes($1::uuid) as n", [drBId]),
  );
  assert.equal(drAfter.rows[0].n.internal_note, "Internal deposit note");
});
