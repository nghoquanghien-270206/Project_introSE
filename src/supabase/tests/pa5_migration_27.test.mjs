// Upgrade an existing #23 chat, not an empty database.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { ACTORS, asRole, bootDb, seedChatAccounts, seedEngagement } from "./chat-fixtures.mjs";

test("Migration #27: personal chat state, exact unread counts and NFR-11", async (t) => {
  const db = await bootDb();
  t.after(() => db.close());
  const { learner, tutor, outsider, admin } = ACTORS;
  const profile = await seedChatAccounts(db);
  const engagement = "31000000-0000-4000-8000-000000000001";
  await seedEngagement(db, {
    reqId: "32000000-0000-4000-8000-000000000001",
    appId: "33000000-0000-4000-8000-000000000001",
    engId: engagement, learnerId: learner, tutorId: tutor, status: "assigned",
    assignedAt: new Date().toISOString(),
  });

  const query = (user, sql, args = []) =>
    asRole(db, "authenticated", user, () => db.query(sql, args));
  const send = async (user, body) =>
    (await query(user, "select send_class_message($1, $2, gen_random_uuid()) as m", [engagement, body])).rows[0].m.id;
  const apply = (user, action, id = null) =>
    query(user, "select set_class_chat_preference($1,$2,$3)", [engagement, action, id]);
  const inbox = async (user) => (await query(user, "select * from class_message_inbox")).rows[0];
  const bodies = async (user) =>
    (await query(user, "select body from class_messages order by message_seq")).rows.map((row) => row.body);
  const unread = async (user) => Number((await inbox(user)).unread_count);
  await send(learner, "Before upgrade");
  const folder = new URL("../migrations/", import.meta.url);
  const files = fs.readdirSync(folder).filter((f) => f.endsWith(".sql")).sort().slice(23, 27);
  assert.equal(files[3], "20261215120000_chat_inbox_preferences.sql");
  for (const file of files) await db.exec(fs.readFileSync(new URL(file, folder), "utf8"));

  await t.test("historical messages start read; profiles point only to public tutors", async () => {
    assert.equal(await unread(tutor), 0);
    assert.equal((await inbox(learner)).counterpart_public_tutor_profile_id, profile);
    assert.equal((await inbox(tutor)).counterpart_public_tutor_profile_id, null);
    await db.query("update tutor_profiles set is_public = false where id=$1", [profile]);
    assert.equal((await inbox(learner)).counterpart_public_tutor_profile_id, null);
  });

  const first = await send(tutor, "One");
  await send(learner, "Mine");
  const second = await send(tutor, "Two");
  await t.test("read cursor uses the last seen ID; stale tabs cannot rewind it", async () => {
    assert.equal(await unread(learner), 2);
    assert.equal(await unread(tutor), 1);
    await apply(learner, "mark_unread");
    assert.equal(await unread(learner), 2);
    await apply(learner, "mark_read", first);
    assert.equal(await unread(learner), 1);
    await apply(learner, "mark_read", second);
    await apply(learner, "mark_read", first);
    assert.equal(await unread(learner), 0);
    await apply(learner, "mark_unread");
    assert.equal(await unread(learner), 1);
    assert.equal(await unread(tutor), 1);
    await assert.rejects(apply(learner, "mark_read", engagement), /CHAT_FORBIDDEN/);
  });

  await t.test("RLS excludes admin, guest and outsiders; preferences are owner-only", async () => {
    await apply(learner, "pin");
    assert.equal((await inbox(learner)).is_pinned, true);
    assert.equal((await inbox(tutor)).is_pinned, false);
    assert.equal((await query(tutor, "select * from class_chat_preferences where is_pinned")).rows.length, 0);
    for (const actor of [outsider, admin]) {
      assert.equal(await inbox(actor), undefined);
      await assert.rejects(apply(actor, "mark_read", first), /CHAT_FORBIDDEN/);
      await assert.rejects(apply(actor, "hide"), /CHAT_FORBIDDEN/);
    }
    await assert.rejects(asRole(db, "anon", null, () => db.query("select * from class_message_inbox")), /permission denied/);
    await assert.rejects(query(learner, "update class_chat_preferences set is_pinned=false"), /permission denied/);
  });

  await t.test("mute suppresses only incoming chat alerts, never messages or unread counts", async () => {
    const alert = (id, type) => db.query(
      "insert into user_notifications (recipient_id,source_event_type,source_event_id,template_key,title,body) " +
      "values ($1,$2,$3,$2,'Title','Body') returning id", [learner, type, id]);
    await apply(learner, "mute");
    const id = await send(tutor, "Muted");
    assert.equal((await alert(id, "direct_message_received")).rows.length, 0);
    assert.equal((await alert(id, "class_assigned")).rows.length, 1);
    assert.equal(await unread(learner), 2);
    await apply(learner, "unmute");
    assert.equal((await alert(id, "direct_message_received")).rows.length, 1);
  });

  await t.test("hiding a sent message updates the sender's preview only", async () => {
    const id = await send(learner, "Personal");
    await assert.rejects(apply(tutor, "hide_message", id), /CHAT_FORBIDDEN/);
    await apply(learner, "hide_message", id);
    await apply(learner, "hide_message", id);
    assert.equal((await inbox(learner)).last_message_preview, "Muted");
    assert.equal((await inbox(tutor)).last_message_preview, "Personal");
    assert.equal((await bodies(learner)).includes("Personal"), false);
    assert.equal((await bodies(tutor)).includes("Personal"), true);
    assert.equal((await query(tutor, "select * from class_chat_hidden_messages")).rows.length, 0);
  });

  await t.test("hide clears history for one user, new messages reopen it; cancellation cascades", async () => {
    await apply(learner, "hide");
    assert.equal((await inbox(learner)).is_hidden, true);
    assert.deepEqual(await bodies(learner), []);
    assert.equal(await unread(learner), 0);
    assert.equal((await inbox(tutor)).is_hidden, false);
    assert.equal((await bodies(tutor)).length, 6);
    await send(tutor, "New");
    assert.equal((await inbox(learner)).is_hidden, false);
    assert.deepEqual(await bodies(learner), ["New"]);
    assert.equal(await unread(learner), 1);
    await apply(learner, "hide");
    assert.equal((await inbox(learner)).is_hidden, true);
    await send(learner, "Reopened by sender");
    assert.equal((await inbox(learner)).is_hidden, false);
    assert.deepEqual(await bodies(learner), ["Reopened by sender"]);
    assert.equal(await unread(learner), 0);
    assert.deepEqual((await bodies(tutor)).slice(-2), ["New", "Reopened by sender"]);
    await db.query("update class_engagements set status='cancelled' where id=$1", [engagement]);
    for (const name of ["class_messages", "class_chat_preferences", "class_chat_hidden_messages"]) {
      assert.equal((await db.query("select * from " + name)).rows.length, 0);
    }
    await assert.rejects(apply(learner, "pin"), /CHAT_FORBIDDEN/);
  });
});
