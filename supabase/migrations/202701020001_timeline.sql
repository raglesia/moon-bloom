begin;
set local search_path=bloom,pg_catalog;
create function bloom.actor() returns uuid language sql stable as $$
 select nullif(current_setting('bloom.actor',true),'')::uuid
$$;
create function bloom.partner(h uuid,m uuid) returns uuid language sql stable security definer set search_path=pg_catalog as $$
 select user_id from public.relationship_members where relationship_id=h and user_id<>m and exists(select from public.relationship_members where relationship_id=h and user_id=m)
$$;
create function bloom.in_home(h uuid) returns boolean language sql stable as $$
 select h=nullif(current_setting('bloom.home',true),'')::uuid and bloom.partner(h,bloom.actor()) is not null
$$;
create table timeline_posts(
 id uuid primary key,home uuid not null,owner_id uuid not null,
 body text not null check(length(body)<=5000), mood text check(length(mood)<=32),location text not null check(length(location)<=120),occasion date,gift uuid,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),published timestamptz,
 pinned boolean not null default false check(not pinned or published is not null),
 version int not null default 1,unique(home,id),
 foreign key(home,owner_id) references public.relationship_members);
create unique index author_pin on timeline_posts(home,owner_id) where pinned;
create index timeline_order on timeline_posts(home,published desc,id desc);
create index timeline_author on timeline_posts(home,owner_id,updated_at desc,id desc);
create index timeline_mood on timeline_posts(home,mood,published desc);
create table timeline_post_media(
 id uuid primary key default gen_random_uuid(),home uuid not null,post uuid not null,asset uuid not null,position int not null check(position between 0 and 9),
 unique(post,position),unique(post,asset),foreign key(home,post) references timeline_posts(home,id) on delete cascade,
 foreign key(home,asset) references media_assets(home,id) on delete cascade);
create index post_asset on timeline_post_media(asset);
create table timeline_comments(
 id uuid primary key,home uuid not null,owner_id uuid not null,post uuid not null,parent uuid,body text check(length(trim(body)) between 1 and 2000),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),version int not null default 1,
 unique(post,id),foreign key(home,post) references timeline_posts(home,id) on delete cascade,
 foreign key(home,owner_id) references public.relationship_members,foreign key(post,parent) references timeline_comments(post,id) on delete cascade);
create index timeline_thread on timeline_comments(post,parent,created_at,id);
create table timeline_reactions(
 id uuid primary key default gen_random_uuid(),home uuid not null,post uuid not null,owner_id uuid not null,reply uuid,
 emoji text not null check(emoji in ('Like','Love','Care','Haha','Wow','Sad')),created_at timestamptz not null default now(),
 unique nulls not distinct(post,reply,owner_id),foreign key(home,post) references timeline_posts(home,id) on delete cascade,
 foreign key(post,reply) references timeline_comments(post,id) on delete cascade,foreign key(home,owner_id) references public.relationship_members);
create table timeline_bookmarks(
 id uuid primary key default gen_random_uuid(),home uuid not null,post uuid not null,owner_id uuid not null,created_at timestamptz not null default now(),unique(owner_id,post),
 foreign key(home,post) references timeline_posts(home,id) on delete cascade,foreign key(home,owner_id) references public.relationship_members);
create table notifications(
 id uuid primary key default gen_random_uuid(),home uuid not null,owner_id uuid not null,sender uuid not null check(sender<>owner_id),post uuid references timeline_posts on delete set null,
 reply uuid references timeline_comments on delete set null,kind text not null check(kind in ('post','reaction','comment','reply','comment reaction')),
 created_at timestamptz not null default now(),seen boolean not null default false,
 foreign key(home,owner_id) references public.relationship_members,foreign key(home,sender) references public.relationship_members);
create unique index notify_once on notifications(owner_id,post,kind,coalesce(reply,post)) where post is not null;
create index notification_history on notifications(home,owner_id,created_at desc,id desc);
create index unread on notifications(owner_id) where not seen;
create function bloom.visible_post(p uuid) returns boolean language sql stable as $$
 select exists(select from bloom.timeline_posts where id=p and published is not null)
$$;
create function bloom.notify_partner(p uuid,r uuid,k text) returns void language plpgsql security definer set search_path=pg_catalog as $$
declare h uuid; sender_id uuid:=bloom.actor(); recipient uuid;
begin
 select home into h from bloom.timeline_posts where id=p and published is not null;
 if not bloom.in_home(h) or h is null then raise exception 'Unavailable';end if;
 recipient:=bloom.partner(h,sender_id);
 if r is not null and not exists(select from bloom.timeline_comments where post=p and id=r and body is not null) then raise exception 'Unavailable';end if;
 insert into bloom.notifications(home,owner_id,sender,post,reply,kind) values(h,recipient,sender_id,p,r,k)
 on conflict (owner_id,post,kind,(coalesce(reply,post))) where post is not null do update set seen=false,created_at=now();
end $$;
-- The fixture database has a synthetic gifts table with the same safe projection.
create function bloom.delivered(h uuid) returns table(id uuid,title text,cover smallint,occasion date,mine boolean)
language sql stable security definer set search_path=pg_catalog as $$
 select g.id,g.title,g.cover,g.occasion,g.author_id=bloom.actor() from public.gifts g
 where g.relationship_id=h and bloom.in_home(h) and bloom.actor() in(g.author_id,g.recipient_id)
 and not g.draft and g.unlock_at<=statement_timestamp()
$$;
alter table timeline_posts add foreign key(gift) references public.gifts(id) on delete set null;
create function bloom.check_thread() returns trigger language plpgsql set search_path=pg_catalog as $$
begin
 if new.parent is not null and not exists(select from bloom.timeline_comments where id=new.parent and post=new.post and parent is null and body is not null) then raise exception 'Invalid reply';end if;
 return new;
end $$;
create trigger thread_depth before insert or update of parent on timeline_comments for each row execute function check_thread();
do $$ declare t text; begin
 foreach t in array array['timeline_posts','timeline_post_media','timeline_reactions','timeline_bookmarks','timeline_comments','notifications'] loop
 execute format('alter table bloom.%I enable row level security',t);
 execute format('revoke all on bloom.%I from public,anon,authenticated',t);
 execute format('grant select,insert,update,delete on bloom.%I to bloom_backend',t);
 execute format('create policy scope on bloom.%I as restrictive to bloom_backend using(bloom.in_home(home))',t);
 end loop;
end $$;
create policy posts_read on timeline_posts for select to bloom_backend using(owner_id=bloom.actor() or published is not null);
create policy posts_write on timeline_posts to bloom_backend using(owner_id=bloom.actor()) with check(owner_id=bloom.actor() and (gift is null or gift in(select id from bloom.delivered(home))));
create policy attachments_read on timeline_post_media for select to bloom_backend using(exists(select from bloom.timeline_posts p where p.id=post));
create policy attachments_write on timeline_post_media to bloom_backend using(exists(select from bloom.timeline_posts p where p.id=post and p.owner_id=bloom.actor())) with check(exists(select from bloom.timeline_posts p where p.id=post and p.owner_id=bloom.actor()) and exists(select from bloom.media_assets a where a.id=asset and a.purpose='memory' and a.deleted_at is null));
create policy comments_read on timeline_comments for select to bloom_backend using(bloom.visible_post(post));
create policy comments_write on timeline_comments to bloom_backend using(owner_id=bloom.actor() and bloom.visible_post(post));
create policy react_read on timeline_reactions for select to bloom_backend using(bloom.visible_post(post));
create policy react_write on timeline_reactions to bloom_backend using(owner_id=bloom.actor() and bloom.visible_post(post));
create policy private_saves on timeline_bookmarks to bloom_backend using(owner_id=bloom.actor() and bloom.visible_post(post));
revoke delete on timeline_comments from bloom_backend;
revoke insert,delete,update on notifications from bloom_backend;
grant update(seen) on notifications to bloom_backend;
create policy private_alerts on notifications to bloom_backend using(owner_id=bloom.actor());
revoke all on function bloom.actor(),bloom.partner(uuid,uuid),bloom.in_home(uuid),bloom.visible_post(uuid),bloom.delivered(uuid),bloom.notify_partner(uuid,uuid,text),bloom.check_thread() from public,anon,authenticated;
grant execute on function bloom.actor(),bloom.partner(uuid,uuid),bloom.in_home(uuid),bloom.visible_post(uuid),bloom.delivered(uuid),bloom.notify_partner(uuid,uuid,text) to bloom_backend;
commit;
