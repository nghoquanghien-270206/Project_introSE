/**
 * PA5 Migration #29 Verification Suite (20261217120000_preserve_reviewer_role_prefix_masking.sql)
 *
 * Replays all 29 ordered SQL migrations on PGlite and verifies:
 *   1. public.mask_reviewer_display_name() preserves normalized two-word Vietnamese role prefixes
 *      ("Phụ huynh", "Học viên", "Học sinh", "Người học") before masking remaining personal name tokens.
 *   2. Real Vietnamese names starting with "Học..." such as "Học Văn An" remain "Học V*** A***".
 *   3. public.public_tutor_reviews reflects the updated SQL function dynamically for anon callers.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { ACTORS, asRole, seedChatAccounts, seedEngagement } from "./chat-fixtures.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(__dirname, "../migrations");
const require = createRequire(import.meta.url);
const { PGlite } = require("@electric-sql/pglite");

async function bootAll29() {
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
    .filter((f) => f.endsWith(".sql"))
    .sort();
  assert.equal(allSql.length, 29, `Expected 29 migrations, got ${allSql.length}`);
  for (const file of allSql) {
    await db.exec(fs.readFileSync(path.join(migrationsDir, file), "utf8"));
  }
  return db;
}

test("Migration #29: SQL mask_reviewer_display_name & public_tutor_reviews preserve role prefixes accurately", async () => {
  const db = await bootAll29();
  try {
    const res = await db.query(`
      select
        public.mask_reviewer_display_name('Phụ huynh Gia Huy') as m_ph_title,
        public.mask_reviewer_display_name('phụ huynh Gia Huy') as m_ph_lower,
        public.mask_reviewer_display_name('Phụ huynh') as m_ph_only,
        public.mask_reviewer_display_name('Học viên Minh Khang') as m_hv,
        public.mask_reviewer_display_name('Học sinh Bảo Ngọc') as m_hs,
        public.mask_reviewer_display_name('Người học An') as m_nh,
        public.mask_reviewer_display_name('Học Văn An') as m_real_name,
        public.mask_reviewer_display_name('Nguyễn Minh Anh') as m_full,
        public.mask_reviewer_display_name('Lê Hoàng') as m_two,
        public.mask_reviewer_display_name('Lan') as m_one,
        public.mask_reviewer_display_name('   ') as m_blank
    `);
    const r = res.rows[0];
    assert.equal(r.m_ph_title, "Phụ huynh G*** H***");
    assert.equal(r.m_ph_lower, "Phụ huynh G*** H***");
    assert.equal(r.m_ph_only, "Phụ huynh");
    assert.equal(r.m_hv, "Học viên M*** K***");
    assert.equal(r.m_hs, "Học sinh B*** N***");
    assert.equal(r.m_nh, "Người học A***");
    assert.equal(r.m_real_name, "Học V*** A***");
    assert.equal(r.m_full, "Nguyễn M*** A***");
    assert.equal(r.m_two, "Lê H***");
    assert.equal(r.m_one, "L***");
    assert.equal(r.m_blank, "Người học");

    // End-to-end check through public.public_tutor_reviews view for anon callers
    const tutorProfileId = await seedChatAccounts(db);
    await db.query("update public.profiles set display_name = 'phụ huynh Gia Huy' where id = $1", [ACTORS.learner]);
    await db.query("update public.profiles set display_name = 'Học Văn An' where id = $1", [ACTORS.learner2]);

    const eng1 = "91000000-0000-4000-8000-000000000001";
    await seedEngagement(db, {
      reqId: "92000000-0000-4000-8000-000000000001",
      appId: "93000000-0000-4000-8000-000000000001",
      engId: eng1,
      learnerId: ACTORS.learner,
      tutorId: ACTORS.tutor,
      status: "assigned",
      assignedAt: new Date().toISOString(),
    });
    const eng2 = "91000000-0000-4000-8000-000000000002";
    await seedEngagement(db, {
      reqId: "92000000-0000-4000-8000-000000000002",
      appId: "93000000-0000-4000-8000-000000000002",
      engId: eng2,
      learnerId: ACTORS.learner2,
      tutorId: ACTORS.tutor,
      status: "assigned",
      assignedAt: new Date().toISOString(),
    });

    await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query("select public.submit_tutor_review($1, 5, 'Rất tận tâm.')", [eng1]),
    );
    await asRole(db, "authenticated", ACTORS.learner2, () =>
      db.query("select public.submit_tutor_review($1, 5, 'Dạy dễ hiểu.')", [eng2]),
    );

    const pubRevs = await asRole(db, "anon", null, () =>
      db.query(
        "select reviewer_masked_name, comment from public.public_tutor_reviews where tutor_profile_id = $1 order by comment asc",
        [tutorProfileId],
      ),
    );
    assert.equal(pubRevs.rows.length, 2);
    assert.equal(pubRevs.rows[0].reviewer_masked_name, "Học V*** A***");
    assert.equal(pubRevs.rows[1].reviewer_masked_name, "Phụ huynh G*** H***");
  } finally {
    await db.close();
  }
});
