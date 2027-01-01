import "server-only";
import { preview } from "./core";
import { check, limit } from "./media";
import { scoped, type Context, type Query, type Row } from "./media-db";
import { syncGifts } from "./timeline-seed";
import { defaults, type Cmd } from "./timeline";
export function settings() {
  return {
    text: Math.min(defaults.text, limit("TIMELINE_TEXT_LIMIT", defaults.text)),
    assets: Math.min(10, limit("TIMELINE_MEDIA_LIMIT", 10)),
    location: Math.min(120, limit("TIMELINE_LOCATION_LIMIT", 120)),
    seconds: Math.max(30, Math.min(60, limit("TIMELINE_POLL_SECONDS", 45))),
  };
}
function page(rows: Row[], size = 10) {
  const last = rows[size - 1];
  return {
    items: rows.slice(0, size),
    cursor: rows.length > size ? [last.stamp, last.id] : undefined,
  };
}
async function feed(q: Query, { home: h, me: m, zone }: Context, x: Cmd) {
  const drafts = x.scope === "drafts",
    pins = x.scope === "all" && !x.id,
    size = x.scope === "home" ? 2 : 10;
  const who = x.scope === "me" || x.scope === "partner" ? x.scope : x.who;
  const rows = await q`with candidates as (
 select p.id,p.body,p.mood,p.location,p.occasion::text,p.version,p.owner_id=${m} mine,p.published::text,p.updated_at::text updated,
 coalesce(p.published,p.updated_at) as sort_date,p.pinned,
 exists(select from timeline_bookmarks b where b.post=p.id and b.owner_id=${m}) saved,
 (select row_to_json(g) from bloom.delivered(${h}) g where g.id=p.gift) gift
 from timeline_posts p where p.home=${h} and (published is null)=${drafts} and (published is not null or owner_id=${m})
 and (${!x.id} or p.id=${x.id}) and (${!who} or (owner_id=${m})=${who === "me"})
 and (${!x.mood} or mood=${x.mood}) and strpos(lower(body),lower(${x.q}))>0
 and (${!x.from} or (coalesce(published,updated_at) at time zone ${zone})::date>=${x.from}::date)
 and (${!x.to} or (coalesce(published,updated_at) at time zone ${zone})::date<=${x.to}::date)
 and (${!["photo", "video"].includes(x.kind || "")} or exists(select from timeline_post_media pm join media_assets a on a.id=pm.asset where pm.post=p.id and a.deleted_at is null and a.purpose='memory' and (a.duration is null)=${x.kind === "photo"}))
 ), batch as (select * from candidates where (${x.scope !== "saved" && x.kind !== "saved"} or saved) and (${x.kind !== "gift"} or gift is not null)
 and (${!x.cursor} or ((not pinned or ${!pins}) and (sort_date,id)<(${x.cursor?.[0]}::timestamptz,${x.cursor?.[1]}::uuid)))
 order by (pinned and ${pins}) desc,sort_date desc,id desc limit ${size + 1})
 select b.*,sort_date::text stamp,
 (select count(*)::int from timeline_comments where post=b.id and body is not null) count,
 coalesce((select json_agg(json_build_object('mine',owner_id=${m},'emoji',emoji)) from timeline_reactions where post=b.id and reply is null),'[]') reactions,
 coalesce((select json_agg(json_build_object('id',a.id,'duration',a.duration,'alt',coalesce(nullif(a.alt,''),a.caption)) order by pm.position)
 from timeline_post_media pm join media_assets a on a.id=pm.asset and a.home=pm.home join media_uploads u on u.id=a.id where pm.post=b.id and a.deleted_at is null and a.purpose='memory' and u.status='published'),'[]') media
 from batch b order by (pinned and ${pins}) desc,sort_date desc,id desc`;
  const memories = ["me", "partner"].includes(x.scope)
    ? (
        await q`select count(*)::int n from media_assets where home=${h} and (owner_id=${m})=${who === "me"} and purpose='memory' and deleted_at is null`
      )[0].n
    : undefined;
  return { ...page(rows, size), memories };
}
export async function timeline(c: Context, x: Cmd) {
  const { home: h, me: m } = c,
    { op, id, post, body, reply, version } = x;
  return scoped(c, async (q) => {
    if (preview()) {
      if (["feed", "write", "gifts"].includes(op)) {
        const [p] = await q`select bloom.partner(${h},${m}) other`;
        if (p.other && m === h) await syncGifts(q, c, p.other);
      }
      await q`set local role bloom_backend`;
    }
    await q`select set_config('bloom.home',${h},true),set_config('bloom.actor',${m},true)`;
    if (op === "pulse")
      return (
        await q`select (select id from timeline_posts where home=${h} and published is not null order by published desc,id desc limit 1) latest,count(*)::int unread from notifications where home=${h} and owner_id=${m} and not seen`
      )[0];
    if (op === "alerts")
      return page(
        await q`select n.id,n.kind,n.seen,n.created_at::text stamp,n.reply,to_jsonb(n)->>'gift' as gift,case when n.reply is null or exists(select from timeline_comments t where t.id=n.reply and t.body is not null) then n.post end post from notifications n where home=${h} and owner_id=${m} and (${!x.cursor} or (created_at,id)<(${x.cursor?.[0]}::timestamptz,${x.cursor?.[1]}::uuid)) order by created_at desc,id desc limit 11`,
      );
    if (op === "read") {
      await q`update notifications set seen=true where home=${h} and owner_id=${m} and (${!id} or id=${id})`;
      return {};
    }
    if (op === "feed") return feed(q, c, x);
    if (op === "gifts")
      return q`select * from bloom.delivered(${h}) order by title`;
    const notify = (p: string, r: string | undefined, k: string) =>
      q`select bloom.notify_partner(${p},${r},${k})`;
    if (op === "write") {
      const l = settings();
      check(
        id &&
          body.length <= l.text &&
          x.media.length <= l.assets &&
          x.location.length <= l.location,
      );
      check(
        body || x.media.length || x.gift,
        "Write something or attach a memory or gift.",
      );
      const [old] =
        await q`select version,published from timeline_posts where id=${id} and home=${h} and owner_id=${m} for update`;
      if (old && !version) return { id };
      check(
        old?.version === version && !(old?.published && x.draft),
        "This post changed. Reload before saving.",
      );
      if (x.gift)
        check(
          (await q`select from bloom.delivered(${h}) where id=${x.gift}`)
            .length,
          "Choose a delivered gift.",
        );
      if (x.media.length) {
        const valid =
          await q`select a.id from media_assets a join media_uploads u using(id) where a.home=${h} and a.purpose='memory' and a.deleted_at is null and u.status='published' and a.id=any(string_to_array(${x.media.join(",")},',')::uuid[]) for share of a`;
        check(
          valid.length === x.media.length,
          "Remove unavailable or repeated memories.",
        );
      }
      if (old) {
        await q`update timeline_posts set body=${body},mood=${x.mood},location=${x.location},occasion=${x.occasion},gift=${x.gift},updated_at=now(),published=case when ${x.draft} then null else coalesce(published,now()) end,version=version+1 where id=${id} and owner_id=${m}`;
        await q`delete from timeline_post_media where post=${id}`;
      } else
        await q`insert into timeline_posts(id,home,owner_id,body,mood,location,occasion,gift,published) values(${id},${h},${m},${body},${x.mood},${x.location},${x.occasion},${x.gift},case when ${x.draft} then null else now() end)`;
      if (x.media.length)
        await q`insert into timeline_post_media(home,post,asset,position) select ${h}::uuid,${id}::uuid,a,n-1 from unnest(string_to_array(${x.media.join(",")},',')::uuid[]) with ordinality t(a,n)`;
      if (!old?.published && !x.draft) await notify(id, undefined, "post");
      return { id };
    }
    check(post);
    const [p] =
      await q`select published,owner_id=${m} mine,version from timeline_posts where home=${h} and id=${post}`;
    check(p);
    if (op === "delete") {
      check(p.mine && version === p.version);
      await q`delete from timeline_posts where id=${post} and owner_id=${m}`;
      return {};
    }
    check(p.published);
    if (op === "thread") {
      if (x.reply) {
        const [r] =
          await q`select parent from timeline_comments where id=${x.reply} and post=${post} and body is not null`;
        check(r);
        x.parent = r.parent || undefined;
      }
      return page(
        await q`select t.id,t.owner_id=${m} mine,t.body,t.version,t.parent,t.created_at::text stamp,t.updated_at::text updated,
 (select count(*)::int from timeline_comments s where s.parent=t.id and s.body is not null) children,
 case when t.body is null then '[]'::json else coalesce((select json_agg(json_build_object('mine',owner_id=${m},'emoji',emoji)) from timeline_reactions where reply=t.id),'[]') end reactions
 from timeline_comments t where post=${post} and (${!x.reply} or t.id=${x.reply}) and parent is not distinct from ${x.parent}::uuid and (body is not null or exists(select from timeline_comments s where s.parent=t.id and s.body is not null))
 and (${!x.cursor} or (created_at,id)>(${x.cursor?.[0]}::timestamptz,${x.cursor?.[1]}::uuid)) order by created_at,id limit 11`,
      );
    }
    if (op === "pin") {
      check(p.mine);
      await q`update timeline_posts set pinned=false where home=${h} and owner_id=${m} and pinned`;
      if (x.value)
        await q`update timeline_posts set pinned=true where id=${post} and owner_id=${m}`;
    } else if (op === "bookmark") {
      if (x.value)
        await q`insert into timeline_bookmarks(home,post,owner_id) values(${h},${post},${m}) on conflict do nothing`;
      else
        await q`delete from timeline_bookmarks where post=${post} and owner_id=${m}`;
    } else if (op === "react") {
      if (reply)
        check(
          (
            await q`select from timeline_comments where post=${post} and id=${reply} and body is not null`
          ).length,
        );
      if (!x.emoji)
        await q`delete from timeline_reactions where post=${post} and reply is not distinct from ${reply}::uuid and owner_id=${m}`;
      else {
        const changed =
          await q`insert into timeline_reactions(home,post,owner_id,reply,emoji) values(${h},${post},${m},${reply},${x.emoji}) on conflict(post,reply,owner_id) do update set emoji=excluded.emoji where timeline_reactions.emoji<>excluded.emoji returning id`;
        if (changed.length)
          await notify(post, reply, reply ? "comment reaction" : "reaction");
      }
    } else if (op === "comment" || op === "erase") {
      check(id);
      if (op === "comment") check(body && body.length <= 2000);
      if (version) {
        check(
          (
            await q`update timeline_comments set body=${op === "erase" ? null : body},updated_at=now(),version=version+1 where post=${post} and id=${id} and owner_id=${m} and body is not null and version=${version} returning id`
          ).length,
          "Comment unavailable or changed.",
        );
      } else {
        check(op === "comment");
        const added =
          await q`insert into timeline_comments(id,home,post,owner_id,parent,body) values(${id},${h},${post},${m},${x.parent},${body}) on conflict(id) do nothing returning id`;
        if (added.length)
          await notify(post, id, x.parent ? "reply" : "comment");
      }
    } else check(false);
    return {};
  });
}
