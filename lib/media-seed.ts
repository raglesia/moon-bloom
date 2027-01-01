import { seedTimeline } from "./timeline-seed";
import sharp from "sharp";
import { readFile } from "node:fs/promises";
import { storage, key } from "./media-storage";
import type { Context, Query } from "./media-db";
import { preview } from "./core";
export async function seed(q: Query, { home, me }: Context) {
  if (!preview()) throw Error();
  const other = crypto.randomUUID(),
    albums: string[] = [];
  await q`insert into public.relationship_members values(${home},${me}),(${home},${other})`;
  for (const title of [
    "Our First Monthsary",
    "Christmas Together",
    "Little Dates",
    "Random Moments",
    "Our Adventures",
  ]) {
    const id = crypto.randomUUID();
    albums.push(id);
    await q`insert into albums(id,home,owner_id,title) values(${id},${home},${albums.length === 2 ? other : me},${title})`;
  }
  for (let i = 0; i < 11; i++) {
    const video = i === 2,
      n = [0, 1, 8, 3, 4, 5, 6, 7, 8, 2, 4][i],
      id = crypto.randomUUID(),
      owner = i % 2 ? other : me;
    const photo = await sharp("fixtures/samples.png")
      .extract({
        left: (n % 3) * 418 + 4,
        top: Math.floor(n / 3) * 418 + 4,
        width: 410,
        height: 410,
      })
      .jpeg()
      .toBuffer();
    const thumb = await sharp(photo).resize(360).webp().toBuffer(),
      original = video ? await readFile("fixtures/sunset.webm") : photo,
      mime = video ? "video/webm" : "image/jpeg";
    await q`insert into media_uploads(id,home,owner_id,purpose,mime,size,meta,status) values(${id},${home},${owner},'memory',${mime},${original.length},'{}','published')`;
    const caption = [
      "Our quiet coast",
      "A little sunshine",
      "Stay until sunset",
      "Coffee for two",
      "Our new friend",
      "The long way home",
      "Christmas lights",
      "Slow Sundays",
      "At golden hour",
      "Last light",
      "Sleepy eyes",
    ][i];
    await q`insert into media_assets(id,home,owner_id,purpose,caption,alt,location,taken,duration,created_at,deleted_at) values(${id},${home},${owner},'memory',${caption},${caption},${i === 0 ? "Palawan" : ""},(now() at time zone 'Asia/Manila')::date-${i === 9 ? 365 : i * 4}::int,${video ? 4 : null},now()-${i}::int*interval '1 day',${i === 10 ? new Date().toISOString() : null})`;
    for (const kind of ["thumb", "display", "original"]) {
      const b = kind === "thumb" ? thumb : original,
        t = kind === "thumb" ? "image/webp" : mime;
      await storage().put(key(id, "memory", kind, video), b, t);
      await q`insert into media_variants(asset,kind,mime,bytes) values(${id},${kind},${t},${b.length})`;
    }
    await q`insert into album_memberships(home,album,asset) values(${home},${albums[[4, 0, 0, 2, 3, 4, 1, 2, 0, 4, 3][i]]},${id})`;
    if (i < 2)
      await q`insert into media_favorites(home,owner_id,asset) values(${home},${me},${id})`;
    if (!i)
      await q`insert into media_comments(home,owner_id,asset,body) values(${home},${other},${id},'Can we go back here someday?')`;
  }
  await seedTimeline(q, { home, me, zone: "Asia/Manila" }, other);
}
