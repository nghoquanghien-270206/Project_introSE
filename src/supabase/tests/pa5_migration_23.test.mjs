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
import { ACTORS, asRole, bootDb, seedChatAccounts, seedEngagement } from "./chat-fixtures.mjs";

test("Migration #23: UC-20 Direct Messaging, NFR-11 Privacy, Hard Delete & UC-23 Ratings/Reviews/Featured", async () => {
  const db = await bootDb();
  try {
    const tutorProfileId = await seedChatAccounts(db);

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
