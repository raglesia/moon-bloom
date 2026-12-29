import { z } from "zod";
export const profile = z.object({
  display_name: z.string().trim().min(1).max(50),
  nickname: z.string().trim().max(40),
  bio: z.string().trim().max(300),
});
export const note = z.string().trim().min(1).max(500);
export const theme = z.enum(["light", "dark", "system"]);
export function preview(
  mode = process.env.NODE_ENV,
  flag = process.env.CHAPTER_PREVIEW,
) {
  return mode === "development" && flag === "1";
}
export function localDate(now: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "numeric",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return {
    day: [get("year"), get("month"), get("day")].join("-"),
    hour: Number(get("hour")),
  };
}
const unit = 86400000;
export function duration(start: string, today: string) {
  const s = new Date(start),
    t = new Date(today),
    y = s.getUTCFullYear(),
    m = s.getUTCMonth();
  function at(n: number) {
    return Date.UTC(
      y,
      m + n,
      Math.min(
        s.getUTCDate(),
        new Date(Date.UTC(y, m + n + 1, 0)).getUTCDate(),
      ),
    );
  }
  let n = Math.max(0, (t.getUTCFullYear() - y) * 12 + t.getUTCMonth() - m);
  if (n && at(n) > +t) n--;
  const next = (step: number) => {
    let i = Math.max(step, Math.floor(n / step) * step);
    if (at(i) < +t) i += step;
    return {
      date: new Date(at(i)).toISOString().slice(0, 10),
      left: (at(i) - +t) / unit,
    };
  };
  return {
    total: Math.max(0, (+t - +s) / unit),
    years: Math.floor(n / 12),
    months: n % 12,
    days: Math.max(0, (+t - at(n)) / unit),
    monthly: next(1),
    annual: next(12),
  };
}
export type Person = z.infer<typeof profile> & { id: string };
export type Note = {
  id: string;
  content: string;
  author_id: string;
  recipient_id: string;
  created_at: string;
};
export type Home = {
  me: Person;
  partner: Person;
  notes: Note[];
  theme: z.infer<typeof theme>;
  start: string;
  zone: string;
  demo: boolean;
};
export function owns(n: Note, id: string) {
  return n.author_id === id;
}
