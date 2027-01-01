import { z } from "zod";
export const moods = [
  "Happy",
  "Loved",
  "Excited",
  "Grateful",
  "Missing You",
  "Romantic",
  "Relaxed",
  "Sleepy",
  "Hungry",
  "Playful",
  "Proud",
  "Sad",
  "Tired",
  "Stressed",
  "Hopeful",
  "Blessed",
] as const;
export const faces = [
  "😊",
  "🥰",
  "🤩",
  "💛",
  "🥺",
  "🌹",
  "😌",
  "😴",
  "🍜",
  "😜",
  "🏆",
  "😢",
  "🥱",
  "😣",
  "🌱",
  "🌻",
];
export const reactions = [
  "Like",
  "Love",
  "Care",
  "Haha",
  "Wow",
  "Sad",
] as const;
export const icons = ["👍", "❤️", "🫶", "😂", "😮", "😢"];
const id = z.uuid(),
  date = z.iso.date().optional();
export const command = z
  .object({
    op: z.enum([
      "feed",
      "write",
      "delete",
      "bookmark",
      "pin",
      "react",
      "thread",
      "comment",
      "erase",
      "alerts",
      "read",
      "pulse",
      "gifts",
    ]),
    id: id.optional(),
    post: id.optional(),
    reply: id.optional(),
    parent: id.optional(),
    version: z.number().int().positive().optional(),
    draft: z.boolean().default(false),
    value: z.boolean().default(false),
    emoji: z.enum(reactions).optional(),
    body: z.string().trim().max(5000).default(""),
    mood: z.enum(moods).optional(),
    location: z.string().trim().max(120).default(""),
    occasion: date,
    media: z.array(id).max(10).default([]),
    gift: id.optional(),
    cursor: z.tuple([z.string().max(45), id]).optional(),
    scope: z
      .enum(["all", "saved", "drafts", "home", "me", "partner"])
      .default("all"),
    who: z.enum(["me", "partner"]).optional(),
    q: z.string().trim().max(200).default(""),
    from: date,
    to: date,
    kind: z.enum(["photo", "video", "gift", "saved"]).optional(),
  })
  .strict();
export type Cmd = z.infer<typeof command>;
export type GiftRef = {
  id: string;
  title: string;
  cover: number;
  occasion: string;
  mine: boolean;
};
export type Thumb = { id: string; duration: number; alt: string };
export type Reaction = { mine: boolean; emoji: (typeof reactions)[number] };
export type Entry = {
  id: string;
  mine: boolean;
  body: string;
  version: number;
  stamp: string;
  updated: string;
  reactions: Reaction[];
};
export type Post = Entry & {
  published: string;
  pinned: boolean;
  saved: boolean;
  count: number;
  media: Thumb[];
  gift: GiftRef | null;
  location: string;
  mood?: (typeof moods)[number];
  occasion: string;
};
export type Reply = Entry & { children: number; parent?: string };
export type Notice = {
  gift?: string | null;
  id: string;
  kind: string;
  post: string;
  reply: string;
  stamp: string;
  seen: boolean;
};
export type Page<T> = {
  items: T[];
  cursor?: [string, string];
  memories?: number;
};
export type Pulse = { latest: string | null; unread: number };
export const defaults = { text: 5000, assets: 10, location: 120, seconds: 45 };
export type Limits = typeof defaults;
