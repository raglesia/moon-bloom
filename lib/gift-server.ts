import "server-only";
import { cookies } from "next/headers";
import { member } from "./server";
import { preview } from "./core";
import { approved } from "./destination";
import { fictional } from "./fictional-gifts";
import type { Command, Shelf } from "./gifts";
export async function access() {
  if (preview()) {
    const key = (await cookies()).get("fiction")?.value;
    if (!key || !/^[a-f0-9-]{36}$/.test(key)) throw Error();
    return { key, db: null, hosts: "example.com" };
  }
  const { db } = await member();
  return { db, key: null, hosts: process.env.GIFT_ALLOWED_HOSTS ?? "" };
}
export async function shelf(
  ctx: Awaited<ReturnType<typeof access>>,
  cmd?: Command,
): Promise<Shelf> {
  if (!ctx.db) return fictional(ctx.key, cmd);
  if (cmd) {
    const { error } = await ctx.db.rpc("gift_write", {
      op: cmd.op,
      target: cmd.id,
      payload: cmd.data ?? { value: cmd.value, comment: cmd.comment },
    });
    if (error) throw Error();
  }
  const { data, error } = await ctx.db.rpc("gift_shelf");
  if (error || !data) throw Error();
  return data;
}
export async function destination(id: string) {
  const ctx = await access(),
    { items } = await shelf(ctx);
  const g = items.find((x) => x.id === id);
  return g && g.state !== "locked" ? approved(g.url, ctx.hosts) : null;
}
