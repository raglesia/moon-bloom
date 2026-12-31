import "server-only";
import { scoped, type Context, type Query } from "./media-db";
import { check, hearts, limits, type Input } from "./media";
import { access, shelf } from "./gift-server";
import { preview } from "./core";
export async function gift(c: Context, id?: string, write = false) {
  const item = (await shelf(await access())).items.find((g) => g.id === id);
  check(
    item &&
      item.state !== "locked" &&
      (!write || item.author_id === (preview() ? "1" : c.me)),
  );
}
export async function usage(q: Query, h: string) {
  const [r] =
    await q`select coalesce(sum(bytes) filter(where duration is null),0)::float8 photos,coalesce(sum(bytes) filter(where duration is not null),0)::float8 videos,coalesce(sum(bytes) filter(where deleted_at is not null),0)::float8 trash,(select coalesce(sum(bytes),0)::float8 from storage_reservations join media_uploads using(id) where home=${h}) pending from media_assets a join media_variants v on v.asset=a.id where home=${h}`;
  return {
    ...limits(),
    ...r,
    total: Number(r.photos) + Number(r.videos) + Number(r.pending),
  };
}
async function gallery(
  q: Query,
  { home: h, me: m, zone: z }: Context,
  x: Input,
) {
  const albums =
    await q`select b.id,b.title,b.description,b.starts::text,b.ends::text,b.owner_id=${m} mine,b.created_at::text created,b.updated_at::text updated,(array_agg(a.id order by (a.id=b.cover) desc nulls last,(a.duration is null) desc,a.created_at desc) filter(where a.id is not null))[1] cover,count(a.id) filter(where duration is null)::int photos,count(duration)::int videos from albums b left join album_memberships l on b.id=l.album left join media_assets a on a.id=l.asset and a.deleted_at is null and a.purpose='memory' where b.home=${h} group by b.id order by b.created_at desc,b.title`;
  const trash = x.tab === "Recently Deleted",
    asc = x.old,
    cap = ["recent", "today"].includes(x.tab) ? 4 : 24;
  const items = await q`with memories as (
 select a.id,caption,alt,location,taken::text,duration,created_at::text created,deleted_at::text deleted,owner_id=${m} mine,
 coalesce(taken,(created_at at time zone ${z})::date)::text as day,
 case when ${x.tab === "recent"} then to_char(created_at at time zone 'UTC','YYYY-MM-DD HH24:MI:SS.US') else coalesce(taken,(created_at at time zone ${z})::date)::text end stamp,
 exists(select from media_favorites f where f.asset=a.id and f.owner_id=${m}) favorite,
 array(select b.title from album_memberships l join albums b on b.id=l.album where l.asset=a.id) albums
 from media_assets a where home=${h} and purpose='memory'
 and (case when ${trash} then deleted_at>now()-interval '30 days' and owner_id=${m} else deleted_at is null end)
 and (${x.id}::uuid is null or a.id=${x.id}) and (${x.album}::uuid is null or exists(select from album_memberships where asset=a.id and album=${x.album}))
 and (${x.tab !== "today"} or (taken is not null and to_char(taken,'MMDD')=to_char(now() at time zone ${z},'MMDD') and taken<(now() at time zone ${z})::date))
 ), page as (select * from memories where (${x.tab !== "Favorites"} or favorite)
 and (${x.tab !== "Photos"} or duration is null) and (${x.tab !== "Videos"} or duration is not null)
 and (${!x.who} or mine=${x.who === "me"}) and day>=${x.starts || ""} and day<=${x.ends || "9999-12-31"}
 and strpos(lower(concat_ws(' ',caption,location,array_to_string(albums,' '))),lower(${x.q}))>0
 and (${!x.cursor} or case when ${asc} then (stamp,id)>(${x.cursor?.[0]},${x.cursor?.[1]}::uuid) else (stamp,id)<(${x.cursor?.[0]},${x.cursor?.[1]}::uuid) end)
 order by case when ${asc} then (stamp,id) end asc,stamp desc,id desc limit ${cap + 1})
 select p.*,coalesce((select json_agg(json_build_object('body',body,'mine',owner_id=${m})) from media_reactions where asset=p.id),'[]') reactions,
 coalesce((select json_agg(json_build_object('body',body,'mine',owner_id=${m},'id',id,'at',created_at) order by created_at) from media_comments where asset=p.id),'[]') comments from page p order by case when ${asc} then (stamp,id) end asc,stamp desc,id desc`;
  const last = items[cap - 1];
  return {
    albums,
    items: items.slice(0, cap),
    cursor: items.length > cap ? [last.stamp, last.id] : undefined,
  };
}
export async function library(c: Context, x: Input) {
  const { home: h, me: m } = c,
    { op, id, album, asset, body } = x;
  if (op === "link" || op === "cover") await gift(c, id, op === "link");
  return scoped(c, async (q) => {
    if (op === "list") return gallery(q, c, x);
    if (op === "usage") return usage(q, h);
    if (op === "avatar")
      return await q`select id,owner_id=${m} mine from media_assets where home=${h} and purpose='avatar' and deleted_at is null`;
    if (op === "clear") {
      await q`update media_assets set deleted_at=now()-interval '31 days' where home=${h} and owner_id=${m} and purpose='avatar' and deleted_at is null`;
      return {};
    }
    if (op === "cover" || op === "link") {
      if (op === "link") {
        if (asset)
          check(
            (
              await q`select id from media_assets where id=${asset} and home=${h} and deleted_at is null and duration is null and exists(select from media_uploads u where u.id=media_assets.id and status='published' for update) and (purpose='memory' or purpose='cover' and owner_id=${m})`
            ).length,
          );
        await q`delete from gift_covers where home=${h} and id=${id} and owner_id=${m}`;
        if (asset)
          await q`insert into gift_covers(id,home,owner_id,asset) values(${id},${h},${m},${asset})`;
      }
      return (
        (
          await q`select asset from gift_covers g join media_assets a on g.asset=a.id where g.home=${h} and g.id=${id} and a.deleted_at is null`
        )[0] ?? {}
      );
    }
    if (op === "album") {
      check(x.title);
      if (!id)
        return (
          await q`insert into albums(home,owner_id,title,description,starts,ends) values(${h},${m},${x.title},${x.description},${x.starts},${x.ends}) returning id`
        )[0];
      if (asset)
        check(
          (
            await q`select 1 from album_memberships l join media_assets a on a.id=l.asset where l.home=${h} and l.album=${id} and l.asset=${asset} and a.deleted_at is null and duration is null`
          ).length,
        );
      check(
        (
          await q`update albums set title=${x.title},description=${x.description},starts=${x.starts},ends=${x.ends},cover=coalesce(${asset},cover),updated_at=now() where id=${id} and home=${h} and owner_id=${m} returning id`
        ).length,
      );
      return { id };
    }
    if (op === "drop") {
      check(
        (
          await q`delete from albums where home=${h} and owner_id=${m} and id=${id} returning id`
        ).length,
      );
      return {};
    }
    const ids = x.ids ?? [id];
    for (const target of ids) {
      const [a] =
        await q`select owner_id=${m} mine,deleted_at is not null trash from media_assets where home=${h} and id=${target} and purpose='memory' and exists(select from media_uploads u where u.id=media_assets.id and status='published') and (deleted_at is null or deleted_at>now()-interval '30 days') for update`;
      check(a && a.trash === (op === "restore"));
      if (op === "delete" || op === "restore") {
        check(a.mine);
        await q`update media_assets set deleted_at=case when ${op === "delete"} then now() else null end where id=${target}`;
      } else if (op === "add" || op === "remove") {
        const [b] =
          await q`update albums set updated_at=now() where home=${h} and id=${album} returning owner_id=${m} mine`;
        check(b);
        if (op === "add")
          await q`insert into album_memberships(home,album,asset) values(${h},${album},${target}) on conflict do nothing`;
        else {
          check(b.mine || a.mine);
          await q`delete from album_memberships where album=${album} and asset=${target}`;
        }
      } else if (op === "favorite") {
        if (x.favorite)
          await q`insert into media_favorites(home,asset,owner_id) values(${h},${target},${m}) on conflict do nothing`;
        else
          await q`delete from media_favorites where asset=${target} and owner_id=${m}`;
      } else if (op === "react") {
        if (body) {
          check(hearts.some((r) => r === body));
          await q`insert into media_reactions(home,asset,owner_id,body) values(${h},${target},${m},${body}) on conflict(asset,owner_id) do update set body=excluded.body`;
        } else
          await q`delete from media_reactions where asset=${target} and owner_id=${m}`;
      } else if (op === "erase")
        check(
          (
            await q`delete from media_comments where asset=${target} and owner_id=${m} and id=${x.comment} returning id`
          ).length,
        );
      else if (op === "comment") {
        check(body);
        if (x.comment)
          check(
            (
              await q`update media_comments set body=${body} where asset=${target} and owner_id=${m} and id=${x.comment} returning id`
            ).length,
          );
        else
          await q`insert into media_comments(home,asset,owner_id,body) values(${h},${target},${m},${body})`;
      } else check(false);
    }
    return {};
  });
}
