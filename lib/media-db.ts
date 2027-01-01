import "server-only";
import postgres from "postgres";
import { databaseTls } from "./database-tls";
import type { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { cookies } from "next/headers";
import { member } from "./server";
import { preview } from "./core";
import { check } from "./media";
import { storage } from "./media-storage";
import { seed } from "./media-seed";
export type Context = { home: string; me: string; zone: string };
// Raw database rows stay inside the server boundary.

export type Row = Record<string, any>;
export type Query = (
  s: TemplateStringsArray,
  ...args: unknown[]
) => Promise<Row[]>;
const g = globalThis as typeof globalThis & {
  mediaDemoV4?: Promise<PGlite>;
  mediaPool?: postgres.Sql;
};
async function demo() {
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite();
  await db.exec(
    "create role anon;create role authenticated;create table public.relationship_members(relationship_id uuid,user_id uuid,primary key(relationship_id,user_id));",
  );
  await db.exec(
    await readFile("supabase/migrations/202701010001_memories.sql", "utf8"),
  );
  await db.exec(
    "create table public.gifts(id uuid primary key,relationship_id uuid,author_id uuid,recipient_id uuid,title text,cover smallint,occasion date,draft boolean,unlock_at timestamptz)",
  );
  await db.exec(
    await readFile("supabase/migrations/202701020001_timeline.sql", "utf8"),
  );
  return db;
}
export async function transaction<T>(fn: (q: Query) => Promise<T>): Promise<T> {
  async function run(exec: (s: string, args: unknown[]) => Promise<Row[]>) {
    const q: Query = (s, ...args) =>
      exec(
        s.reduce((a, b, i) => a + "$" + i + b),
        args.map((a) => a ?? null),
      );
    await q`set local search_path=bloom,pg_catalog`;
    return fn(q);
  }
  if (preview()) {
    const db = await (g.mediaDemoV4 ??= demo());
    return db.transaction((tx) =>
      run(async (s, a) => (await tx.query<Row>(s, a)).rows),
    );
  }
  check(process.env.MEDIA_DATABASE_URL, "Storage unavailable.");
  const pool = (g.mediaPool ??= createPool(process.env.MEDIA_DATABASE_URL));
  return pool.begin((tx) =>
    run(async (s, a) => tx.unsafe(s, a as string[])),
  ) as Promise<T>;
}
function createPool(connection: string) {
  const config = databaseTls(connection, process.env.MEDIA_DATABASE_CA_PEM);
  return postgres(config.connection, {
    ssl: config.ssl,
    prepare: false,
    max: process.env.VERCEL ? 2 : 4,
    idle_timeout: 20,
    connect_timeout: 12,
    onnotice: () => {},
  });
}
export async function context() {
  if (preview()) {
    const home = (await cookies()).get("fiction")?.value;
    check(home && /^[a-f0-9-]{36}$/.test(home));
    const c = { home, me: home, zone: "Asia/Manila" };
    await transaction(async (q) => {
      if (
        !(
          await q`select 1 from public.relationship_members where relationship_id=${home}`
        ).length
      )
        await seed(q, c);
    });
    return c;
  }
  const { home, id: me, db } = await member();
  storage();
  const { data } = await db
    .from("relationships")
    .select("timezone")
    .eq("id", home)
    .single();
  check(data);
  return { home, me, zone: data.timezone as string };
}
export function scoped<T>(c: Context, fn: (q: Query) => Promise<T>) {
  return transaction(async (q) => {
    await q`select pg_advisory_xact_lock(hashtextextended(${c.home},0))`;
    check(
      (await q`select 1 where bloom.require_member(${c.home},${c.me})`).length,
    );
    return fn(q);
  });
}
