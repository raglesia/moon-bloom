import type { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { expect } from "vitest";
import type { Shelf } from "../lib/gifts";
export async function policies(db: PGlite, a: string, b: string, c: string) {
  await db.exec("reset role");
  await db.exec(
    readFileSync("supabase/migrations/202612300001_gift_studio.sql", "utf8"),
  );
  await db.exec(
    "insert into chapter_private.gift_hosts values ('example.com')",
  );
  const as = (id: string) =>
    db.exec("set role authenticated;set test.uid='" + id + "'");
  const [gift, draft, secret] = [
    crypto.randomUUID(),
    crypto.randomUUID(),
    crypto.randomUUID(),
  ];
  const data = {
    title: "Secret title",
    message: "Confidential",
    category: "Other",
    description: "Surprise",
    theme: 2,
    cover: 3,
    url: "https://example.com/private",
    draft: false,
    hidden: false,
    unlock_at: "2099-04-10T00:00:00Z",
  };
  const write = (op: string, id = gift, payload: object = {}) =>
    db.query("select gift_write($1,$2,$3)", [op, id, JSON.stringify(payload)]);
  const read = async () =>
    (await db.query<{ s: Shelf }>("select gift_shelf() s")).rows[0].s.items;
  await as(a);
  await write("create", gift, data);
  await write("create", draft, { ...data, draft: true });
  await write("create", secret, { ...data, hidden: true });
  await expect(
    write("create", crypto.randomUUID(), { ...data, url: "https://evil.com/" }),
  ).rejects.toThrow();
  await write("edit", gift, { ...data, title: "Edited" });
  expect(await read()).toHaveLength(3);
  await as(c);
  expect(await read()).toEqual([]);
  await expect(write("create", crypto.randomUUID(), data)).rejects.toThrow();
  await as(b);
  expect(await read()).toEqual([
    { id: gift, theme: 2, state: "locked", unlock_at: expect.any(String) },
  ]);
  expect((await db.query("select * from gifts")).rows).toHaveLength(0);
  for (const op of ["open", "react", "comment", "delete", "edit"])
    await expect(
      write(op, gift, { ...data, value: "Heart" }),
    ).rejects.toThrow();
  await expect(db.query("update gifts set draft=false")).rejects.toThrow();
  // Boundary uses one statement timestamp for the write and stable reader.
  await db.exec("reset role;set test.uid='" + b + "'");
  const edge = await db.query<{ ok: boolean }>(
    "update gifts set unlock_at=statement_timestamp() where id=$1 returning unlock_at<=statement_timestamp() as ok",
    [gift],
  );
  expect(edge.rows[0].ok).toBe(true);
  await db.exec(`do $$ begin
    update gifts set unlock_at=statement_timestamp()+interval '1 microsecond' where id='${secret}';
    if exists(select from jsonb_array_elements(gift_shelf()->'items') i where i->>'id'='${secret}') then raise exception 'early visibility';end if;
    update gifts set unlock_at=statement_timestamp() where id='${secret}';
    if not exists(select from jsonb_array_elements(gift_shelf()->'items') i where i->>'id'='${secret}' and i->>'state'='available') then raise exception 'late visibility';end if;
    update gifts set unlock_at='2099-01-01' where id='${secret}';
  end $$`);
  await as(b);
  expect(await read()).toMatchObject([{ title: "Edited", state: "available" }]);
  await expect(write("edit", gift, data)).rejects.toThrow();
  await expect(write("delete")).rejects.toThrow();
  await Promise.all([write("open"), write("open")]);
  const opened = await db.query("select * from gift_openings");
  expect(opened.rows).toHaveLength(1);
  await write("open");
  expect((await db.query("select * from gift_openings")).rows).toEqual(
    opened.rows,
  );
  await expect(db.query("delete from gift_openings")).rejects.toThrow();
  for (const value of ["Heart", "Love"]) await write("react", gift, { value });
  expect((await db.query("select reaction from gift_reactions")).rows).toEqual([
    { reaction: "Love" },
  ]);
  await write("react", gift, { value: "" });
  expect((await db.query("select * from gift_reactions")).rows).toHaveLength(0);
  await write("comment", gift, { value: "hello" });
  const comment = (
    await db.query<{ id: string }>("select id from gift_comments")
  ).rows[0].id;
  await as(a);
  await expect(write("open")).rejects.toThrow();
  for (const op of ["revise", "erase"])
    await expect(write(op, gift, { value: "no", comment })).rejects.toThrow();
  await as(b);
  await write("revise", gift, { value: "thanks", comment });
  await write("erase", gift, { comment });
  await as(a);
  await write("delete");
  await as(b);
  expect(await read()).toEqual([]);
  expect((await db.query("select * from gift_openings")).rows).toHaveLength(0);
}
