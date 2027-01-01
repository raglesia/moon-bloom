import { test, expect, vi } from "vitest";
import { transaction } from "../lib/media-db";
import { command } from "../lib/timeline";
import { timeline } from "../lib/timeline-server";
import { seed } from "../lib/media-seed";
vi.mock("server-only", () => ({}));
vi.mock("../lib/core", () => ({ preview: () => true }));
vi.mock("../lib/server", () => ({ member: vi.fn() }));
test("timeline authorization, visibility, notifications and pagination", async () => {
  const uid = () => crypto.randomUUID(),
    home = uid(),
    a = { home, me: home, zone: "Asia/Manila" };
  await transaction((q) => seed(q, a));
  const b = {
    ...a,
    me: await transaction(
      async (q) => (await q`select bloom.partner(${home},${home}) id`)[0].id,
    ),
  };
  const call = async (actor: typeof a, op: string, data = {}) =>
    JSON.parse(
      JSON.stringify(await timeline(actor, command.parse({ op, ...data }))),
    );
  await expect(call({ ...a, me: uid() }, "feed")).rejects.toThrow();
  const first = await call(a, "feed"),
    next = await call(a, "feed", { cursor: first.cursor });
  expect(first.items).toHaveLength(10);
  expect(new Set([...first.items, ...next.items].map((i) => i.id)).size).toBe(
    13,
  );
  expect(first.items[0].pinned).toBe(true);
  const asset = first.items[1].media[0].id;
  expect((await call(a, "gifts")).length).toBe(2);
  expect(JSON.stringify(first)).not.toMatch(
    /example.com|A secret getaway|picnic by the sea/,
  );
  const post = uid(),
    draft = { id: post, body: "secret words", draft: true, media: [asset] };
  await call(a, "write", draft);
  expect((await call(b, "feed", { scope: "drafts" })).items).toHaveLength(0);
  expect((await call(b, "feed", { q: "secret words" })).items).toHaveLength(0);
  await expect(
    call(b, "comment", { id: uid(), post, body: "no" }),
  ).rejects.toThrow();
  await expect(
    call(a, "write", { ...draft, id: uid(), gift: uid() }),
  ).rejects.toThrow();
  const publish = { ...draft, draft: false, version: 1 };
  await call(a, "write", publish);
  await expect(call(a, "write", publish)).rejects.toThrow();
  await expect(call(b, "write", { ...publish, version: 2 })).rejects.toThrow();
  await expect(call(b, "pin", { post, value: true })).rejects.toThrow();
  await call(a, "pin", { post, value: true });
  await call(b, "bookmark", { post, value: true });
  expect((await call(a, "feed", { id: post })).items[0].saved).toBe(false);
  expect((await call(b, "feed", { scope: "saved" })).items).toHaveLength(1);
  for (const emoji of ["Love", "Like", "Like"])
    await call(b, "react", { post, emoji });
  expect((await call(a, "feed", { id: post })).items[0].reactions).toEqual([
    { mine: false, emoji: "Like" },
  ]);
  await call(b, "react", { post });
  const parent = uid(),
    child = uid();
  for (let n = 0; n < 2; n++)
    await call(b, "comment", { post, id: parent, body: "hello" });
  await call(a, "comment", { post, id: child, parent, body: "reply" });
  await expect(
    call(a, "comment", { post, id: uid(), parent: child, body: "nested" }),
  ).rejects.toThrow();
  await expect(
    call(a, "erase", { post, id: parent, version: 1 }),
  ).rejects.toThrow();
  await call(b, "react", { post, reply: child, emoji: "Care" });
  await call(b, "erase", { post, id: parent, version: 1 });
  expect((await call(a, "thread", { post })).items[0].body).toBeNull();
  expect((await call(a, "thread", { post, parent })).items[0].body).toBe(
    "reply",
  );
  expect(
    (await call(a, "alerts")).items.filter(
      (i: { kind: string }) => i.kind === "reaction",
    ),
  ).toHaveLength(1);
  const before = await call(b, "pulse");
  await call(a, "read");
  expect(await call(b, "pulse")).toEqual(before);
  await transaction(
    (q) => q`update bloom.media_assets set deleted_at=now() where id=${asset}`,
  );
  expect((await call(a, "feed", { id: post })).items[0].media).toHaveLength(0);
  await expect(call(a, "write", { ...draft, id: uid() })).rejects.toThrow();
  await expect(call(b, "delete", { post, version: 2 })).rejects.toThrow();
  await call(a, "delete", { post, version: 2 });
  expect((await call(b, "alerts")).items[0].post).toBeNull();
  const once = { id: uid(), body: "published once" };
  await call(b, "write", once);
  await call(b, "write", once);
  expect((await call(a, "feed", { q: once.body })).items).toHaveLength(1);
  const gift = (await call(b, "gifts"))[0].id;
  const shared = { id: uid(), gift, body: "A little surprise" };
  await call(b, "write", shared);
  const readGift = async () =>
    (await call(b, "feed", { id: shared.id })).items[0].gift;
  expect((await readGift()).id).toBe(gift);
  await transaction(
    (q) =>
      q`update public.gifts set unlock_at=now()+interval '1 day' where id=${gift}`,
  );
  expect(await readGift()).toBeNull();
  const denied = uid();
  await expect(call(b, "write", { id: denied, gift })).rejects.toThrow();
  expect((await call(b, "feed", { id: denied })).items).toHaveLength(0);
  await transaction(
    (q) =>
      q`update public.gifts set draft=true,unlock_at=now() where id=${gift}`,
  );
  expect(await readGift()).toBeNull();
  await transaction((q) => q`delete from public.gifts where id=${gift}`);
  expect(await readGift()).toBeNull();
  await call(b, "write", { id: shared.id, version: 1, body: "Edited" });
  expect((await call(b, "feed", { id: shared.id })).items[0].body).toBe(
    "Edited",
  );
}, 30000);
