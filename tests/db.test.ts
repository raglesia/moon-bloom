import { policies } from "./gift-policy";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { test, expect } from "vitest";
test("migration, provisioning, membership, RLS and authorship", async () => {
  const db = new PGlite();
  const [a, b, c] = [1, 2, 3].map(
    (i) => "00000000-0000-4000-8000-00000000000" + i,
  );
  await db.exec(
    `create role authenticated;create role anon;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values ('${a}'),('${b}'),('${c}');create function auth.uid() returns uuid language sql stable as $$ select current_setting('test.uid')::uuid $$;grant usage on schema auth to authenticated;`,
  );
  await db.exec(
    readFileSync("supabase/migrations/202612290001_home.sql", "utf8"),
  );
  await db.exec(
    readFileSync("supabase/provision.sql", "utf8")
      .replaceAll("FIRST_UUID", a)
      .replaceAll("SECOND_UUID", b),
  );
  await db.exec(
    `insert into profiles(id,display_name) values ('${c}','Third')`,
  );
  for (const slot of [1, 2, 3])
    await expect(
      db.exec(
        `insert into relationship_members(relationship_id,user_id,slot) select id,'${c}',${slot} from relationships`,
      ),
    ).rejects.toThrow(/constraint/);
  const as = (id: string) =>
    db.exec(`set role authenticated;set test.uid='${id}'`);
  await as(a);
  await expect(db.exec("delete from relationship_members")).rejects.toThrow(
    /permission/,
  );
  await expect(
    db.exec(
      `insert into love_notes(relationship_id,author_id,recipient_id,content) select id,'${b}','${a}','forged' from relationships`,
    ),
  ).rejects.toThrow(/security/);
  await db.exec(
    `insert into love_notes(relationship_id,author_id,recipient_id,content) select id,'${a}','${b}','hello' from relationships`,
  );
  await as(b);
  expect((await db.query("select * from love_notes")).rows).toHaveLength(1);
  for (const q of [
    "update love_notes set content='bad'",
    "delete from love_notes",
    "update profiles set bio='bad' where id='" + a + "'",
  ])
    expect((await db.query(q + " returning *")).rows).toHaveLength(0);
  await as(c);
  for (const t of [
    "profiles",
    "relationships",
    "relationship_members",
    "love_notes",
    "user_preferences",
  ])
    expect((await db.query("select * from " + t)).rows).toHaveLength(0);
  await as(a);
  expect(
    (await db.query("update love_notes set content='ok' returning *")).rows,
  ).toHaveLength(1);
  expect(
    (await db.query("delete from love_notes returning *")).rows,
  ).toHaveLength(1);
  await policies(db, a, b, c);
  await db.exec("reset role");
  await db.exec(
    readFileSync("supabase/migrations/202612310001_moon_bloom.sql", "utf8"),
  );
  expect(
    (await db.query("select relationship_name from relationships")).rows,
  ).toEqual([{ relationship_name: "Moon & Bloom" }]);
  await db.close();
}, 30000);
