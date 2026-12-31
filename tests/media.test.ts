import { expect, test, vi } from "vitest";
import { readFile } from "node:fs/promises";
import { request, validate } from "../lib/media";
import { processFile } from "../lib/media-process";
import { upload, cleanup } from "../lib/media-upload";
import { transaction } from "../lib/media-db";
import { library } from "../lib/media-library";
import { storage, key } from "../lib/media-storage";
vi.mock("server-only", () => ({}));
vi.mock("../lib/core", () => ({ preview: () => true }));
vi.mock("../lib/server", () => ({ member: vi.fn() }));
vi.mock("../lib/gift-server", () => ({
  access: async () => ({}),
  shelf: async () => ({
    items: [{ state: "locked", id: "00000000-0000-4000-8000-000000000001" }],
  }),
}));
const parse = (op: string, fields = {}) => request.parse({ op, ...fields });
test("bounded validation and stripped photos", async () => {
  expect(() =>
    validate(parse("init", { size: 25000001, mime: "image/png" })),
  ).toThrow();
  expect(() => parse("init", { key: "custom" })).toThrow();
  expect(() => parse("init", { mime: "image/heic" })).toThrow();
  const jpeg = await readFile("fixtures/sunset.jpg");
  await expect(processFile(jpeg, "image/png")).rejects.toThrow();
  expect((await processFile(jpeg, "image/jpeg")).format).toBe("image/webp");
});
test("embedded media lifecycle with two actors and local storage", async () => {
  const home = crypto.randomUUID(),
    zone = "Asia/Manila",
    a = { home, zone, me: crypto.randomUUID() },
    b = { home, zone, me: crypto.randomUUID() };
  await transaction(
    (q) =>
      q`insert into public.relationship_members values(${home},${a.me}),(${home},${b.me})`,
  );
  const bytes = await readFile("fixtures/sunset.jpg"),
    init = parse("init", { size: bytes.length, mime: "image/jpeg" });
  const start = async () => {
    const { id } = await upload(a, init);
    return id!;
  };
  vi.stubEnv("MEDIA_STORAGE_LIMIT_BYTES", "1500000");
  const both = await Promise.allSettled([start(), start()]);
  vi.unstubAllEnvs();
  expect(both.filter((v) => v.status === "fulfilled")).toHaveLength(1);
  for (const r of both)
    if (r.status === "fulfilled")
      await upload(a, parse("cancel", { id: r.value }));
  const bad = await start();
  await expect(upload(a, parse("finish", { id: bad }))).rejects.toThrow();
  const id = await start(),
    finish = parse("finish", { id });
  await storage().put(key(id, "memory", "pending", false), bytes, "image/jpeg");
  await expect(upload(b, finish)).rejects.toThrow();
  await upload(a, finish);
  expect(await upload(a, finish)).toEqual({ id });
  const call = (actor: typeof a, op: string, fields: object = { id }) =>
    library(actor, parse(op, fields)) as Promise<Record<string, unknown>>;
  await expect(
    call({ ...b, me: crypto.randomUUID() }, "list", {}),
  ).rejects.toThrow();
  await call(a, "favorite", { id, favorite: true });
  await call(a, "react", { id, body: "❤️" });
  await call(a, "react", { id, body: "✨" });
  await call(b, "comment", { id, body: "Hi" });
  const { items } = (await call(a, "list", {
    tab: "Favorites",
  })) as unknown as import("../lib/media").Library;
  expect(items[0].reactions).toHaveLength(1);
  expect((await call(b, "list", { tab: "Favorites" })).items).toEqual([]);
  await expect(
    call(a, "erase", { id, comment: items[0].comments[0].id }),
  ).rejects.toThrow();
  const album = (await call(b, "album", { title: "Sea" })).id;
  await call(a, "add", { id, album });
  await expect(call(a, "drop", { id: album })).rejects.toThrow();
  await expect(call(b, "delete")).rejects.toThrow();
  await expect(
    call(b, "cover", { id: "00000000-0000-4000-8000-000000000001" }),
  ).rejects.toThrow();
  await call(a, "delete");
  expect((await call(b, "list", { album })).items).toEqual([]);
  await call(a, "restore");
  await call(a, "delete");
  await upload(a, parse("purge", { id }));
  await expect(
    storage().read(key(id, "memory", "original", false)),
  ).rejects.toThrow();
  const expired = await start();
  await transaction(
    (q) =>
      q`update media_uploads set expires=now()-interval '1 hour' where id=${expired}`,
  );
  await expect(upload(a, parse("finish", { id: expired }))).rejects.toThrow();
  await cleanup();
  await cleanup();
  expect((await call(a, "usage")).total).toBe(0);
  const avatar = await upload(
    a,
    parse("init", {
      size: bytes.length,
      mime: "image/jpeg",
      purpose: "avatar",
    }),
  );
  await storage().put(
    key(avatar.id!, "avatar", "pending", false),
    bytes,
    "image/jpeg",
  );
  await upload(a, parse("finish", { id: avatar.id }));
  await call(b, "clear", {});
  expect(await call(a, "avatar", {})).toHaveLength(1);
  await call(a, "clear", {});
  expect(await call(a, "avatar", {})).toHaveLength(0);
  await cleanup();
  await transaction(async (q) => {
    await q`insert into media_uploads(home,owner_id,purpose,mime,size,meta,status) select ${home},${a.me},'memory','image/jpeg',10,'{}','published' from generate_series(1,28)`;
    await q`insert into media_assets(id,home,owner_id,purpose,caption,alt,location) select id,home,owner_id,purpose,'test','','' from media_uploads where status='published'`;
  });
  const page = (await call(
    a,
    "list",
    {},
  )) as unknown as import("../lib/media").Library;
  const next = (await call(a, "list", {
    cursor: page.cursor,
  })) as unknown as import("../lib/media").Library;
  expect(page.items).toHaveLength(24);
  expect(new Set([...page.items, ...next.items].map((f) => f.id)).size).toBe(
    28,
  );
  await transaction(
    (q) => q`update media_assets set deleted_at=now()-interval '31 days'`,
  );
  const objects = (
    globalThis as typeof globalThis & { blobs: Map<string, Buffer> }
  ).blobs;
  const offline = vi.spyOn(objects, "delete").mockImplementationOnce(() => {
    throw Error("offline");
  });
  try {
    expect((await cleanup()).failed).toBe(1);
  } finally {
    offline.mockRestore();
  }
  await cleanup();
  expect(await transaction((q) => q`select id from media_assets`)).toHaveLength(
    0,
  );
}, 30000);
