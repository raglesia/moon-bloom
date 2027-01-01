import "server-only";
import type { Gift, Command, Shelf, Parcel } from "./gifts";
// Per-login server memory only. No real credentials, persistence or network.
const globalDemo = globalThis as typeof globalThis & {
  chapters?: Map<string, Gift[]>;
};
const sessions = (globalDemo.chapters ??= new Map<string, Gift[]>());
function seed() {
  const time = Date.now();
  return [
    "Our first monthsary",
    "A sky full of wishes",
    "A picnic by the sea",
    "A quiet Sunday",
    "A secret getaway",
  ].map((title, i): Gift => {
    const sent = i === 3;
    return {
      title,
      id: crypto.randomUUID(),
      author_id: sent ? "1" : "2",
      recipient_id: sent ? "2" : "1",
      description: [
        "A month of little moments by the sea.",
        "A tiny constellation, just for you.",
        "Pack a picnic basket.",
        "A slow morning for two.",
        "Meet me at sunrise.",
      ][i],
      message:
        "I’d choose you again, in every chapter. Thank you for making the ordinary days my favorites.",
      category: i === 0 ? "Monthsary" : "Just Because",
      theme: [0, 3, 2, 4, 1][i],
      cover: [0, 3, 2, 4, 1][i],
      occasion: null,
      url: "https://example.com/",
      hidden: i === 4,
      draft: sent,
      state: sent ? "draft" : "available",
      created_at: new Date(time - [4, 0, 1, 2, 3][i] * 86400000).toISOString(),
      unlock_at: new Date(
        time + [-345600000, -10000, 172800000, -10000, 300000][i],
      ).toISOString(),
      opened: i === 0 ? new Date(time - 86400000).toISOString() : null,
      reactions: i === 0 ? { "1": "Heart" } : {},
      comments: [],
    };
  });
}
export function fictional(key: string, cmd?: Command): Shelf {
  if (!sessions.has(key)) {
    if (sessions.size >= 50) sessions.delete(sessions.keys().next().value!);
    sessions.set(key, seed());
  }
  const rows = sessions.get(key)!,
    now = new Date().toISOString();
  const available = (g: Gift) =>
    !g.draft && Date.parse(g.unlock_at) <= Date.parse(now);
  if (cmd) {
    const { op, id, data, value = "", comment } = cmd,
      g = rows.find((x) => x.id === id);
    if (op === "create" && data && !g)
      rows.unshift({
        ...data,
        unlock_at: data.unlock_at || now,
        id,
        author_id: "1",
        recipient_id: "2",
        created_at: now,
        state: "draft",
        opened: null,
        reactions: {},
        comments: [],
      });
    else if (!g) throw Error();
    else if (op === "edit" && data && g.author_id === "1") {
      if (available(g) && (data.draft || data.unlock_at)) throw Error();
      Object.assign(g, data, {
        version: data.version,
        unlock_at: available(g) ? g.unlock_at : data.unlock_at || now,
      });
    } else if (op === "delete" && g.author_id === "1")
      rows.splice(rows.indexOf(g), 1);
    else if (!available(g)) throw Error();
    else if (op === "open" && g.recipient_id === "1") g.opened ??= now;
    else if (op === "react") {
      if (value) g.reactions["1"] = value;
      else delete g.reactions["1"];
    } else if (op === "comment")
      g.comments.push({
        id: crypto.randomUUID(),
        body: value,
        user_id: "1",
        created_at: now,
      });
    else {
      const c = g.comments.find((x) => x.id === comment && x.user_id === "1");
      if (!c) throw Error();
      if (op === "erase") g.comments.splice(g.comments.indexOf(c), 1);
      else if (op === "revise") c.body = value;
      else throw Error();
    }
  }
  const items: Parcel[] = [];
  for (const g of rows) {
    if (!available(g) && g.author_id !== "1") {
      if (!g.draft && !g.hidden)
        items.push({
          state: "locked",
          id: g.id,
          theme: g.theme,
          unlock_at: g.unlock_at,
        });
    } else
      items.push({
        ...g,
        state: g.draft ? "draft" : available(g) ? "available" : "scheduled",
      });
  }
  return structuredClone({ now, items });
}
