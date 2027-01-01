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
  await db.exec(
    readFileSync("supabase/migrations/202701010001_memories.sql", "utf8"),
  );
  expect(
    (
      await db.query(
        "select * from pg_tables where schemaname='bloom' and rowsecurity",
      )
    ).rows,
  ).toHaveLength(10);
  await expect(
    db.exec(
      "insert into bloom.albums(home,owner_id,title) select id,'" +
        c +
        "','invalid' from relationships",
    ),
  ).rejects.toThrow(/foreign key/);
  for (const role of ["anon", "authenticated"]) {
    await db.exec("set role " + role);
    for (const t of [
      "media_uploads",
      "storage_reservations",
      "media_assets",
      "media_variants",
      "media_comments",
      "albums",
      "gift_covers",
    ])
      await expect(db.exec("select * from bloom." + t)).rejects.toThrow(
        /permission/,
      );
    await db.exec("reset role");
  }
  await db.exec(
    readFileSync("supabase/migrations/202701020001_timeline.sql", "utf8"),
  );
  for (const role of ["anon", "authenticated"]) {
    await db.exec("set role " + role);
    await expect(db.exec("select * from bloom.timeline_posts")).rejects.toThrow(
      /permission/,
    );
    await db.exec("reset role");
  }
  await db.exec(
    readFileSync("supabase/migrations/202701030001_gift_websites.sql", "utf8"),
  );
  for (const role of ["anon", "authenticated", "bloom_backend"]) {
    await db.exec("set role " + role);
    for (const t of [
      "website_files",
      "website_grants",
      "website_uploads",
      "website_active",
      "website_versions",
    ])
      await expect(db.exec("select * from bloom." + t)).rejects.toThrow(
        /permission/,
      );
    await db.exec("reset role");
  }
  await db.exec(`insert into gifts select '${c}',id,'${a}','${b}','Garden','','Hi','Other','https://example.com',0,0,null,false,true,now()+interval '1 day' from relationships;
insert into bloom.website_uploads values('${a}','${c}','${a}',100,'reserved',now()+interval '10 minutes');
select bloom.website_publish('${a}','garden','{}',jsonb_build_array(jsonb_build_object('path','index.html','mime','text/html','digest',repeat('a',64),'bytes',10)));
select bloom.website_publish('${a}','garden','{}','[]');
insert into bloom.website_active values('${c}','${a}');
insert into bloom.website_grants values(sha256('one'),'${a}','${b}',false,false,now()+interval '30 seconds');`);
  const exchange = async () =>
    (
      await db.query(
        "select bloom.website_exchange('garden',sha256('one'),sha256('two')) ok",
      )
    ).rows;
  expect(await exchange()).toEqual([{ ok: false }]);
  await db.exec(`update gifts set unlock_at=now() where id='${c}';
insert into gift_openings(gift_id) values ('${c}') on conflict do nothing;
insert into gift_reactions values('${c}','${b}','Heart');
update gift_reactions set reaction='Happy' where gift_id='${c}'`);
  expect(
    (await db.query(`select kind from bloom.notifications where gift='${c}'`))
      .rows,
  ).toHaveLength(3);
  expect(await exchange()).toEqual([{ ok: true }]);
  expect(await exchange()).toEqual([{ ok: false }]);
  const assets = async (host = "garden") =>
    (
      await db.query(
        "select * from bloom.website_asset($1,sha256('two'),'index.html')",
        [host],
      )
    ).rows;
  expect(await assets()).toHaveLength(1);
  expect(await assets("other")).toHaveLength(0);
  await db.exec(
    "update bloom.website_grants set expires=now()-interval '1 second'",
  );
  expect(await assets()).toHaveLength(0);
  await db.exec("delete from bloom.website_active");
  expect(
    (await db.query("select * from bloom.website_grants")).rows,
  ).toHaveLength(0);
  await db.close();
}, 30000);
