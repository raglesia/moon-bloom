begin;
create schema bloom;
revoke all on schema bloom from public, anon, authenticated;
set local search_path=bloom,public;
create table media_uploads(
 id uuid primary key default gen_random_uuid(), home uuid not null, owner_id uuid not null,
 purpose text not null check(purpose in ('memory','avatar','cover')),
 mime text not null, size int not null check(size>0), meta jsonb not null,
 status text not null default 'pending' check(status in ('pending','processing','published','cancelled','purging')),
 created_at timestamptz not null default now(), expires timestamptz not null default now()+interval '30 minutes',
 foreign key(home,owner_id) references public.relationship_members(relationship_id,user_id),
 unique(home,id,owner_id,purpose)
);
create table storage_reservations(id uuid primary key references media_uploads on delete cascade, bytes bigint not null check(bytes>0));
create table media_assets(
 id uuid primary key,home uuid not null,owner_id uuid not null,purpose text not null,
 caption text not null,alt text not null,location text not null,taken date,duration real,
 created_at timestamptz not null default now(),deleted_at timestamptz,
 unique(home,id),foreign key(home,id,owner_id,purpose) references media_uploads(home,id,owner_id,purpose) on delete cascade
);
create unique index one_avatar on media_assets(home,owner_id) where purpose='avatar' and deleted_at is null;
create index gallery on media_assets(home,purpose,deleted_at,taken desc,id);
create index upload_cleanup on media_uploads(status,expires);
create table media_variants(id uuid primary key default gen_random_uuid(),asset uuid not null references media_assets on delete cascade,kind text not null check(kind in ('original','display','thumb')),mime text not null,bytes bigint not null check(bytes>0),unique(asset,kind));
create table albums(id uuid primary key default gen_random_uuid(),home uuid not null,owner_id uuid not null,title text not null check(length(trim(title)) between 1 and 100),description text not null default '',starts date,ends date,cover uuid references media_assets on delete set null,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),check(ends>=starts),unique(home,id),foreign key(home,owner_id) references public.relationship_members(relationship_id,user_id));
create table album_memberships(id uuid primary key default gen_random_uuid(),home uuid not null,album uuid not null,asset uuid not null,unique(album,asset),foreign key(home,album) references albums(home,id) on delete cascade,foreign key(home,asset) references media_assets(home,id) on delete cascade);
create index member_asset on album_memberships(asset);
create table media_favorites(id uuid primary key default gen_random_uuid(),home uuid not null,owner_id uuid not null,asset uuid not null,created_at timestamptz not null default now(),unique(asset,owner_id),foreign key(home,asset) references media_assets(home,id) on delete cascade,foreign key(home,owner_id) references public.relationship_members(relationship_id,user_id));
create table media_reactions(id uuid primary key default gen_random_uuid(),home uuid not null,owner_id uuid not null,asset uuid not null,created_at timestamptz not null default now(),body text not null check(length(body)<=12),unique(asset,owner_id),foreign key(home,asset) references media_assets(home,id) on delete cascade,foreign key(home,owner_id) references public.relationship_members(relationship_id,user_id));
create table media_comments(id uuid primary key default gen_random_uuid(),home uuid not null,owner_id uuid not null,asset uuid not null,created_at timestamptz not null default now(),body text not null check(length(trim(body)) between 1 and 500),foreign key(home,asset) references media_assets(home,id) on delete cascade,foreign key(home,owner_id) references public.relationship_members(relationship_id,user_id));
create index comment_asset on media_comments(asset,created_at);
create table gift_covers(id uuid primary key,home uuid not null,owner_id uuid not null,asset uuid not null,foreign key(home,asset) references media_assets(home,id) on delete cascade,foreign key(home,owner_id) references public.relationship_members(relationship_id,user_id));
-- Preview has no public gift table. Real installations cascade draft removal.
do $$ begin
 if to_regclass('public.gifts') is not null then
 alter table bloom.gift_covers add constraint linked_gift foreign key(id) references public.gifts(id) on delete cascade;
 end if;
end $$;
create role bloom_backend nologin;
grant usage on schema bloom to bloom_backend;
grant select,insert,update,delete on all tables in schema bloom to bloom_backend;
create function bloom.require_member(h uuid, m uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog as $member$
begin
 perform 1 from public.relationship_members where relationship_id=h and user_id=m for key share;
 return found;
end $member$;
revoke all on function bloom.require_member(uuid,uuid) from public,anon,authenticated;
grant execute on function bloom.require_member(uuid,uuid) to bloom_backend;
do $$ declare t record; begin
 for t in select tablename from pg_tables where schemaname='bloom' loop
 execute format('alter table bloom.%I enable row level security',t.tablename);
 execute format('create policy backend on bloom.%I for all to bloom_backend using (true) with check (true)',t.tablename);
 execute format('revoke all on bloom.%I from public,anon,authenticated',t.tablename);
 end loop;
end $$;
commit;
