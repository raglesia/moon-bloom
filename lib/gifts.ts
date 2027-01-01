import { z } from "zod";
export const categories = [
  "Monthsary",
  "Anniversary",
  "Birthday",
  "Christmas",
  "Valentine's Day",
  "New Year",
  "Just Because",
  "Mini Game",
  "Other",
] as const;
export const themes = [
  "Sunflower Garden",
  "Moonlit Ocean",
  "Sleeping Cat",
  "Starry Night",
  "Blush Romance",
  "Classic Gift Box",
];
export const reactions = [
  "Heart",
  "Love",
  "Happy",
  "Touched",
  "Surprise",
] as const;
const art = z.number().int().min(0).max(5);
export const details = z.object({
  version: z.uuid().optional(),
  title: z.string().trim().min(1).max(90),
  description: z.string().trim().max(240),
  message: z.string().trim().max(2000),
  category: z.enum(categories),
  url: z.string().trim().max(2048),
  theme: art,
  cover: art,
  occasion: z.iso.date().nullable(),
  draft: z.boolean(),
  hidden: z.boolean(),
  unlock_at: z.iso.datetime({ offset: true }).nullable(),
});
export type Details = z.infer<typeof details>;
export type Gift = Omit<Details, "unlock_at"> & {
  id: string;
  author_id: string;
  recipient_id: string;
  created_at: string;
  unlock_at: string;
  state: "draft" | "scheduled" | "available";
  opened: string | null;
  reactions: Record<string, string>;
  comments: { id: string; user_id: string; body: string; created_at: string }[];
};
export type Parcel =
  Gift | { state: "locked"; id: string; theme: number; unlock_at: string };
export type Shelf = { now: string; items: Parcel[] };
export const command = z.object({
  op: z.enum([
    "create",
    "edit",
    "delete",
    "open",
    "react",
    "comment",
    "revise",
    "erase",
  ]),
  id: z.uuid(),
  data: details.optional(),
  confirmReplacement: z.boolean().optional(),
  value: z.string().trim().max(500).optional(),
  comment: z.uuid().optional(),
});
export type Command = z.infer<typeof command>;
export function wallTime(iso: string, zone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (key: string) => parts.find((p) => p.type === key)!.value;
  return (
    [get("year"), get("month"), get("day")].join("-") +
    "T" +
    get("hour") +
    ":" +
    get("minute")
  );
}
export function utcTime(local: string, zone: string) {
  const t = Date.parse(local + "Z");
  if (!Number.isFinite(t)) return null;
  // Try offsets from both sides of a daylight-saving change. Reject gaps and folds.
  const choices = new Set<string>();
  for (const delta of [-86400000, 0, 86400000]) {
    const probe = t + delta;
    const offset =
      Date.parse(wallTime(new Date(probe).toISOString(), zone) + "Z") - probe;
    const iso = new Date(t - offset).toISOString();
    if (wallTime(iso, zone) === local) choices.add(iso);
  }
  return choices.size === 1 ? [...choices][0] : null;
}
export function stamp(iso: string, zone: string) {
  return new Date(iso).toLocaleString("en-US", {
    timeZone: zone,
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
