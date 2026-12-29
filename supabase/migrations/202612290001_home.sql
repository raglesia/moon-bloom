begin;
create table public.profiles (
 id uuid primary key references auth.users on delete cascade,
 display_name text not null check(length(trim(display_name)) between 1 and 50),
 nickname text not null default '' check(length(nickname)<=40),
 avatar_path text, bio text not null default '' check(length(bio)<=300),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.relationships (
 id uuid primary key default gen_random_uuid(),
 relationship_name text not null default 'Chapter 18',
 relationship_start_date date not null default '2026-11-18',
 timezone text not null default 'Asia/Manila',
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index only_home on public.relationships ((true));
create table public.relationship_members (
 relationship_id uuid not null references public.relationships on delete cascade,
 user_id uuid not null unique references public.profiles on delete cascade,
 slot smallint not null check(slot in (1,2)),
 joined_at timestamptz not null default now(),
 primary key(relationship_id,user_id), unique(relationship_id,slot)
);
create table public.user_preferences (
 user_id uuid primary key references public.profiles on delete cascade,
 theme text not null default 'system' check(theme in ('system','light','dark')),
 notification_preferences jsonb not null default '{}',
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.love_notes (
 id uuid primary key default gen_random_uuid(),
 relationship_id uuid not null, author_id uuid not null, recipient_id uuid not null,
 content text not null check(length(trim(content)) between 1 and 500 and content ~ '[^[:space:]]'),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check(author_id<>recipient_id),
 foreign key(relationship_id,author_id) references public.relationship_members,
 foreign key(relationship_id,recipient_id) references public.relationship_members
);
create index notes_recent on public.love_notes(relationship_id,created_at desc,id);
create function public.touch_home() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=now(); return new; end $$;
do $$
declare t text;
begin
 foreach t in array array['profiles','relationships','user_preferences','love_notes','relationship_members'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public, anon, authenticated',t);
 execute format('grant select on public.%I to authenticated',t);
 if t <> 'relationship_members' then
 execute format('create trigger touch before update on public.%I for each row execute function public.touch_home()',t);
 end if;
 end loop;
end $$;
-- A member can read only their own membership. Profiles use a non-recursive helper.
create policy membership on public.relationship_members for select to authenticated using(user_id=(select auth.uid()));
create schema chapter_private;
revoke all on schema chapter_private from public;
grant usage on schema chapter_private to authenticated;
create function chapter_private.shares_home(target uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.relationship_members a join public.relationship_members b using(relationship_id)
 where a.user_id=auth.uid() and b.user_id=target)
$$;
revoke all on function chapter_private.shares_home(uuid) from public;
grant execute on function chapter_private.shares_home(uuid) to authenticated;
create policy residents on public.profiles for select to authenticated using(chapter_private.shares_home(id));
create policy own_profile on public.profiles for update to authenticated using(id=auth.uid() and chapter_private.shares_home(id)) with check(id=auth.uid());
grant update(display_name,nickname,bio) on public.profiles to authenticated;
create policy home on public.relationships for select to authenticated using(id in(select relationship_id from public.relationship_members));
create policy preferences on public.user_preferences for all to authenticated using(user_id=auth.uid() and chapter_private.shares_home(user_id)) with check(user_id=auth.uid() and chapter_private.shares_home(user_id));
grant update(theme) on public.user_preferences to authenticated;
create policy letters on public.love_notes for select to authenticated using(auth.uid() in(author_id,recipient_id) and relationship_id in(select relationship_id from public.relationship_members));
create policy writer on public.love_notes for all to authenticated using(author_id=auth.uid() and relationship_id in(select relationship_id from public.relationship_members)) with check(author_id=auth.uid() and relationship_id in(select relationship_id from public.relationship_members));
grant insert(relationship_id,author_id,recipient_id,content),update(content),delete on public.love_notes to authenticated;
commit;
