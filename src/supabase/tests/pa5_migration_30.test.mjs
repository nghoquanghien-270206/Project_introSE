import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { ACTORS, asRole, bootDb, seedChatAccounts, seedEngagement } from "./chat-fixtures.mjs";

test("DEF-TH-13: each participant can dismiss a cancelled engagement independently", async (t) => {
  const db = await bootDb();
  t.after(() => db.close());
  const folder = new URL("../migrations/", import.meta.url);
  const files = fs.readdirSync(folder).filter(f => f.endsWith(".sql")).sort().slice(23, 30);
  assert.equal(files.at(-1), "20261219120000_cancelled_chat_dismissals.sql");
  for (const file of files) await db.exec(fs.readFileSync(new URL(file, folder), "utf8"));

  const { learner, tutor, admin, outsider } = ACTORS;
  await seedChatAccounts(db);
  const id = "31000000-0000-4000-8000-000000000001";
  await seedEngagement(db, {
    reqId: "32000000-0000-4000-8000-000000000001",
    appId: "33000000-0000-4000-8000-000000000001",
    engId: id, learnerId: learner, tutorId: tutor, status: "assigned",
    assignedAt: new Date().toISOString(),
  });
  const query = (user, sql, args = []) =>
    asRole(db, "authenticated", user, () => db.query(sql, args));
  const apply = (user, action) => query(user, "select set_class_chat_preference($1,$2)", [id, action]);
  const inbox = async user => (await query(user,
    "select id, is_hidden from class_message_inbox where engagement_id=$1", [id])).rows;

  await query(learner, "select send_class_message($1, 'Hello', gen_random_uuid())", [id]);
  await apply(tutor, "pin");
  assert.equal((await inbox(tutor))[0].is_hidden, false);
  await db.query("update class_engagements set status='cancelled' where id=$1", [id]);
  assert.deepEqual(await inbox(learner), []);
  for (const user of [admin, outsider]) await assert.rejects(apply(user, "hide"), /CHAT_FORBIDDEN/);
  for (const action of ["pin", "mute", "mark_unread", "hide_message"]) {
    await assert.rejects(apply(tutor, action), /CHAT_FORBIDDEN/);
  }
  await assert.rejects(query(learner,
    "insert into cancelled_chat_dismissals values ($1,$2)", [id, tutor]), /permission denied/);
  await apply(learner, "hide");
  await apply(learner, "hide");
  assert.deepEqual(await inbox(learner), [{ id: null, is_hidden: true }]);
  assert.deepEqual(await inbox(tutor), []);
  await apply(tutor, "hide");
  assert.deepEqual(await inbox(tutor), [{ id: null, is_hidden: true }]);
  assert.deepEqual(await inbox(outsider), []);
  assert.deepEqual(await inbox(admin), []);
  assert.equal((await db.query("select * from cancelled_chat_dismissals")).rows.length, 2);
  for (const table of ["class_conversations", "class_messages", "class_chat_preferences"]) {
    assert.deepEqual((await db.query("select * from " + table)).rows, []);
  }
});
