import { z } from "zod";
export const types = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/quicktime",
  "video/webm",
] as const;
export const hearts = ["❤️", "🥰", "😂", "😍", "✨"] as const;
const uuid = z.uuid(),
  date = z.iso.date().optional();
export const request = z
  .object({
    op: z.enum([
      "list",
      "init",
      "finish",
      "cancel",
      "usage",
      "album",
      "drop",
      "add",
      "remove",
      "favorite",
      "react",
      "comment",
      "erase",
      "delete",
      "restore",
      "purge",
      "avatar",
      "clear",
      "cover",
      "link",
    ]),
    id: uuid.optional(),
    album: uuid.optional(),
    asset: uuid.optional(),
    comment: uuid.optional(),
    ids: z.array(uuid).min(1).max(50).optional(),
    body: z.string().trim().min(1).max(500).optional(),
    title: z.string().trim().min(1).max(100).optional(),
    description: z.string().max(500).default(""),
    starts: date,
    ends: date,
    caption: z.string().max(500).default(""),
    alt: z.string().max(300).default(""),
    location: z.string().max(120).default(""),
    taken: date,
    favorite: z.boolean().default(false),
    purpose: z.enum(["memory", "avatar", "cover"]).default("memory"),
    size: z.number().int().positive().max(2000000000).optional(),
    mime: z.enum(types).optional(),
    tab: z
      .enum([
        "All Memories",
        "Photos",
        "Videos",
        "Albums",
        "Favorites",
        "Recently Deleted",
        "recent",
        "today",
      ])
      .default("All Memories"),
    q: z.string().max(100).default(""),
    old: z.boolean().default(false),
    who: z.enum(["me", "partner"]).optional(),
    cursor: z.tuple([z.string().max(40), uuid]).optional(),
  })
  .strict();
export type Input = z.infer<typeof request>;
export type Album = {
  id: string;
  title: string;
  description: string;
  starts: string;
  ends: string;
  cover: string;
  mine: boolean;
  photos: number;
  videos: number;
  created: string;
  updated: string;
};
export type Memory = {
  id: string;
  caption: string;
  location: string;
  alt: string;
  taken: string;
  day: string;
  created: string;
  mine: boolean;
  duration: number;
  favorite: boolean;
  deleted: string;
  albums: string[];
  reactions: { mine: boolean; body: string }[];
  comments: { mine: boolean; id: string; body: string; at: string }[];
};
export type Library = {
  items: Memory[];
  albums: Album[];
  cursor?: [string, string];
};
export function limit(key: string, fallback: number) {
  const v = Number(process.env[key] || fallback);
  if (!Number.isSafeInteger(v) || v <= 0) throw Error();
  return v;
}
export function limits() {
  return {
    image: limit("MEDIA_MAX_IMAGE_BYTES", 25000000),
    video: limit("MEDIA_MAX_VIDEO_BYTES", 500000000),
    quota: limit("MEDIA_STORAGE_LIMIT_BYTES", 10000000000),
    batch: Math.min(50, limit("MEDIA_BATCH", 20)),
    parallel: Math.min(3, limit("MEDIA_PARALLEL", 3)),
  };
}
export class Problem extends Error {}
export function check(
  ok: unknown,
  message = "Unavailable or unauthorized.",
): asserts ok {
  if (!ok) throw new Problem(message);
}
export function validate(x: Input) {
  check(x.size && x.mime, "Choose a JPEG, PNG, WebP, MP4, MOV or WebM.");
  const video = x.mime.startsWith("video/");
  check(!video || x.purpose === "memory", "Choose a photo.");
  check(
    x.size <= (video ? limits().video : limits().image),
    "File exceeds upload limit.",
  );
  return x.size;
}
