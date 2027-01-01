import "server-only";
import { transaction, scoped, type Context, type Row } from "./media-db";
import { usage } from "./media-library";
import { storage, key } from "./media-storage";
import { processFile } from "./media-process";
import { check, validate, type Input } from "./media";
import { buffer } from "node:stream/consumers";
const pending = (id: string) => key(id, "", "pending", false);
export function checkProcessor(mime?: string) {
  if (mime?.startsWith("video/"))
    check(
      !process.env.VERCEL && process.env.MEDIA_VIDEO_UPLOADS !== "0",
      "Video uploads are unavailable on this host. Choose a photo instead.",
    );
}
const kinds = ["original", "thumb", "display"] as const;
export async function destroy(u: Row) {
  const store = storage();
  for (const kind of kinds)
    await store.remove(key(u.id, u.purpose, kind, u.mime.startsWith("video/")));
  await store.remove(pending(u.id));
  await transaction(async (q) => {
    await q`delete from storage_reservations where id=${u.id} and exists(select from media_uploads where id=${u.id} and status in ('cancelled','purging'))`;
    await q`delete from media_uploads where id=${u.id} and (status='purging' or status='cancelled' and expires<now())`;
  });
}
export async function cleanup() {
  const rows = await transaction(
    async (
      q,
    ) => q`update media_uploads u set status=case when status='published' then 'purging' else 'cancelled' end where u.id in
 (select t.id from media_uploads t left join media_assets a on t.id=a.id where
 t.status<>'purging' and ((t.status<>'published' and t.expires<now()) or a.deleted_at<=now()-interval '30 days' or
 (a.purpose='cover' and a.created_at<now()-interval '1 day' and not exists(select from gift_covers g where g.asset=a.id)))
 limit 50 for update of t skip locked) and status<>'purging' returning u.*`,
  );
  const retry = await transaction(
    (q) => q`select * from media_uploads where status='purging' limit 50`,
  );
  let failed = 0;
  for (const u of [...rows.filter((r) => r.status !== "purging"), ...retry])
    try {
      await destroy(u);
    } catch {
      failed++;
    }
  return { failed };
}
// Serialize the memory-intensive stage per Node process. Direct PUTs remain parallel.
let processor = Promise.resolve();
async function serialized<T>(job: () => Promise<T>) {
  const result = processor.then(job);
  processor = result.then(
    () => {},
    () => {},
  );
  return result;
}
export async function upload(c: Context, x: Input) {
  const store = storage(),
    { home: h, me: m } = c;
  if (x.op === "init") {
    checkProcessor(x.mime);
    const size = validate(x),
      reserved = size + (x.mime!.startsWith("video") ? size : 0) + 1000000;
    const id = crypto.randomUUID();
    await scoped(c, async (q) => {
      const used = await usage(q, h);
      const [inflight] =
        await q`select count(*)::int n from media_uploads where home=${h} and owner_id=${m} and status in ('pending','processing') and expires>now()`;
      check(
        inflight.n < used.parallel,
        "Finish or cancel active uploads first.",
      );
      check(used.total + reserved <= used.quota, "Not enough storage.");
      if (x.album)
        check(
          x.purpose === "memory" &&
            (await q`select id from albums where home=${h} and id=${x.album}`)
              .length,
        );
      await q`insert into media_uploads(id,home,owner_id,purpose,mime,size,meta) values(${id},${h},${m},${x.purpose},${x.mime},${size},${JSON.stringify(x)}::jsonb)`;
      await q`insert into storage_reservations values(${id},${reserved})`;
    });
    try {
      return { id, url: await store.authorize(id, size, x.mime!) };
    } catch (e) {
      await upload(c, { ...x, op: "cancel", id });
      throw e;
    }
  }
  const id = x.id;
  check(id);
  if (x.op === "purge" || x.op === "cancel") {
    const u = await scoped(c, async (q) => {
      const [row] =
        x.op === "purge"
          ? await q`update media_uploads set status='purging' where home=${h} and owner_id=${m} and id=${id} and purpose='memory' and exists(select from media_assets where id=${id} and deleted_at is not null) returning *`
          : await q`update media_uploads set status='cancelled' where home=${h} and owner_id=${m} and id=${id} and status in ('pending','cancelled') returning *`;
      check(row);
      return row;
    });
    await destroy(u);
    return {};
  }
  const u = await scoped(c, async (q) => {
    const [row] =
      await q`select * from media_uploads where id=${id} and home=${h} and owner_id=${m} and (status='published' or status='pending' and expires>now()) for update`;
    check(row, "Expired or already processing.");
    if (row.status === "pending") checkProcessor(row.mime);
    if (row.status === "pending")
      await q`update media_uploads set status='processing',expires=now()+interval '30 minutes' where id=${id}`;
    return row;
  });
  if (u.status === "published") return { id };
  return serialized(async () => {
    try {
      await store.verify(pending(id), u.size);
      const bytes = await buffer(await store.read(pending(id)));
      check(bytes.length === u.size);
      const result = await processFile(bytes, u.mime),
        meta = u.meta as Input;
      const total = kinds.reduce((n, k) => n + result[k].length, 0);
      const mime = {
        original: u.mime,
        display: result.format,
        thumb: result.duration ? "image/jpeg" : "image/webp",
      };
      for (const k of kinds)
        await store.put(
          key(id, u.purpose, k, !!result.duration),
          result[k],
          mime[k],
        );
      await store.remove(pending(id));
      await scoped(c, async (q) => {
        check(
          (
            await q`update media_uploads set status='published' where id=${id} and status='processing' and expires>now() returning id`
          ).length,
        );
        await q`delete from storage_reservations where id=${id}`;
        const used = await usage(q, h);
        check(
          used.total + total <= used.quota,
          "Not enough storage for derivatives.",
        );
        if (u.purpose === "avatar")
          await q`update media_assets set deleted_at=now()-interval '31 days' where home=${h} and owner_id=${m} and purpose='avatar' and deleted_at is null`;
        await q`insert into media_assets(id,home,owner_id,purpose,caption,alt,location,taken,duration) values(${id},${h},${m},${u.purpose},${meta.caption},${meta.alt},${meta.location},${meta.taken},${result.duration})`;
        for (const k of kinds)
          await q`insert into media_variants(asset,kind,mime,bytes) values(${id},${k},${mime[k]},${result[k].length})`;
        if (meta.album)
          await q`insert into album_memberships(home,album,asset) values(${h},${meta.album},${id})`;
        if (meta.favorite && u.purpose === "memory")
          await q`insert into media_favorites(home,asset,owner_id) values(${h},${id},${m})`;
      });
      return { id };
    } catch (error) {
      const rows = await transaction(
        (q) =>
          q`update media_uploads set status='cancelled' where id=${id} and status='processing' returning *`,
      );
      if (rows.length) await destroy(u);
      throw error;
    }
  });
}
