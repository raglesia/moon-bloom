import type { Context, Query } from "./media-db";
import { fictional } from "./fictional-gifts";
import { preview } from "./core";
export async function syncGifts(q: Query, c: Context, other: string) {
  if (!preview()) throw Error();
  const gifts = fictional(c.home).items.flatMap((g) =>
    g.state === "available"
      ? [
          {
            id: g.id,
            title: g.title,
            cover: g.cover,
            occasion: g.occasion,
            author: g.author_id === "1" ? c.me : other,
            recipient: g.author_id === "1" ? other : c.me,
          },
        ]
      : [],
  );
  const json = JSON.stringify(gifts);
  await q`delete from public.gifts where relationship_id=${c.home} and id not in(select (j->>'id')::uuid from jsonb_array_elements(${json}::jsonb) j)`;
  await q`insert into public.gifts select id,${c.home}::uuid,author,recipient,title,cover,occasion,false,now()-interval '1 minute' from jsonb_to_recordset(${json}::jsonb) as g(id uuid,author uuid,recipient uuid,title text,cover smallint,occasion date) on conflict(id) do update set title=excluded.title,cover=excluded.cover,occasion=excluded.occasion`;
  return gifts[0]?.id;
}
export async function seedTimeline(q: Query, c: Context, other: string) {
  const gift = await syncGifts(q, c, other),
    { home: h, me: m } = c;
  const photos =
    await q`select id from media_assets where home=${h} and deleted_at is null order by created_at desc`;
  const texts = [
    "Let’s keep a little list of the places we want to see together. First up, the islands. 🌻",
    "Salt in our hair, sand in our shoes. Can we do this all over again?",
    "Four seconds of my favorite evening.",
    "Something to open over morning coffee.",
    "You saved me the last piece. I noticed. 💛",
    "A slow Sunday, two coffees, nowhere to be.",
    "A new friend on our walk home.",
    "I still smile when our song comes on.",
    "Take the long road with me?",
    "Wishing you were here for this sunset.",
    "The lights are up already!",
    "Tea on the balcony tonight?",
    "Packing our picnic basket for tomorrow.",
    "An idea for our next little adventure…",
  ];
  for (const [i, body] of texts.entries()) {
    const id = crypto.randomUUID(),
      draft = i === texts.length - 1,
      owner = i % 2 && !draft ? other : m;
    await q`insert into timeline_posts(id,home,owner_id,body,mood,location,gift,pinned,published,updated_at) values(${id},${h},${owner},${body},${i === 1 ? "Grateful" : i === 4 ? "Loved" : null},${i === 1 ? "Palawan" : ""},${i === 3 ? gift : null},${i === 0},case when ${draft} then null else now()-interval '1 hour'*${i === 0 ? 72 : i}::int end,now()-interval '1 hour'*${i === 0 ? 72 : i}::int)`;
    const positions =
      [[0, 1], [0, 1, 9], [2], [], [], [3], [4], [], [5], [8], [6], [], [7]][
        i
      ] || [];
    for (const [p, n] of positions.entries())
      await q`insert into timeline_post_media(home,post,asset,position) values(${h},${id},${photos[n].id},${p})`;
    if (i === 1) {
      const parent = crypto.randomUUID();
      await q`insert into timeline_bookmarks(home,post,owner_id) values(${h},${id},${m})`;
      await q`insert into timeline_reactions(home,post,owner_id,emoji) values(${h},${id},${m},'Love')`;
      await q`insert into timeline_comments(id,home,post,owner_id,body,parent) values(${parent},${h},${id},${m},'Same time next summer?',null),(gen_random_uuid(),${h},${id},${other},'It’s a date. 🌊',${parent})`;
    }
    if (i === 1 || i === 3)
      await q`insert into notifications(home,post,sender,owner_id,kind) values(${h},${id},${other},${m},'post')`;
  }
}
