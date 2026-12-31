begin;
-- Only the project owner can approve destinations for the write RPC.
create table chapter_private.gift_hosts(host text primary key check(host=lower(host) and host ~ '^[a-z0-9.-]+[.][a-z]{2,}$'));
revoke all on chapter_private.gift_hosts from public, anon, authenticated;
alter table chapter_private.gift_hosts enable row level security;

create table public.gifts(
 id uuid primary key,
 relationship_id uuid not null,
 author_id uuid not null,
 recipient_id uuid not null check(recipient_id<>author_id),
 foreign key(relationship_id,author_id) references public.relationship_members,
 foreign key(relationship_id,recipient_id) references public.relationship_members,
 title text not null check(length(trim(title)) between 1 and 90),
 description text not null check(length(description)<=240),
 message text not null check(length(message)<=2000),
 category text not null check(category in ('Monthsary','Anniversary','Birthday','Christmas','Valentine''s Day','New Year','Just Because','Mini Game','Other')),
 url text not null check(length(url)<=2048),
 theme smallint not null check(theme between 0 and 5),
 cover smallint not null check(cover between 0 and 5),
 occasion date,
 draft boolean not null,
 hidden boolean not null,
 unlock_at timestamptz not null check(isfinite(unlock_at)),
 created_at timestamptz not null default statement_timestamp(),
 updated_at timestamptz not null default statement_timestamp(),
 check(draft or (length(url)>0 and length(trim(message))>0))
);
create index gifts_received on public.gifts(recipient_id,unlock_at) where not draft;
create index gifts_sent on public.gifts(author_id,created_at);
create table public.gift_openings(
 gift_id uuid primary key references public.gifts on delete cascade,
 opened_at timestamptz not null default clock_timestamp()
);
create table public.gift_reactions(
 gift_id uuid references public.gifts on delete cascade,
 user_id uuid references public.profiles,
 reaction text not null check(reaction in ('Heart','Love','Happy','Touched','Surprise')),
 primary key(gift_id,user_id)
);
create table public.gift_comments(
 id uuid primary key default gen_random_uuid(),
 gift_id uuid not null references public.gifts on delete cascade,
 user_id uuid not null references public.profiles,
 body text not null check(length(body) between 1 and 500 and body ~ '[^[:space:]]'),
 created_at timestamptz not null default statement_timestamp()
);
create index gift_conversation on public.gift_comments(gift_id,created_at);
do $$
declare t text;
begin
 foreach t in array array['gifts','gift_openings','gift_reactions','gift_comments'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select on public.%I to authenticated',t);
 if t<>'gifts' then
 execute format('create policy available on public.%I for select to authenticated using(exists(select from public.gifts g where g.id=gift_id and not g.draft and g.unlock_at<=statement_timestamp()))',t);
 end if;
 end loop;
end $$;
create policy readable on public.gifts for select to authenticated using(
 relationship_id in (select relationship_id from public.relationship_members) and
 (author_id=auth.uid() or (recipient_id=auth.uid() and not draft and unlock_at<=statement_timestamp()))
);

-- RLS hides entire scheduled rows. Only this projection can expose a wrapped teaser.
create function public.gift_shelf() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('now',statement_timestamp(),'items',coalesce(jsonb_agg(
 case when g.author_id<>auth.uid() and g.unlock_at>statement_timestamp() then
 jsonb_build_object('id',g.id,'theme',g.theme,'unlock_at',g.unlock_at,'state','locked')
 else to_jsonb(g)||jsonb_build_object(
 'state',case when g.draft then 'draft' when g.unlock_at>statement_timestamp() then 'scheduled' else 'available' end,
 'opened',(select opened_at from public.gift_openings where gift_id=g.id),
 'reactions',coalesce((select jsonb_object_agg(user_id,reaction) from public.gift_reactions where gift_id=g.id),'{}'),
 'comments',coalesce((select jsonb_agg(c order by c.created_at,c.id) from public.gift_comments c where gift_id=g.id),'[]'))
 end order by case when g.author_id<>auth.uid() and g.unlock_at>statement_timestamp() then g.unlock_at else g.created_at end desc),'[]'))
 from public.gifts g join public.relationship_members m on m.relationship_id=g.relationship_id and m.user_id=auth.uid()
 where g.author_id=auth.uid() or (g.recipient_id=auth.uid() and not g.draft and (not g.hidden or g.unlock_at<=statement_timestamp()))
$$;

create function public.gift_write(op text, target uuid, payload jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid(); partner uuid; home uuid; old public.gifts%rowtype;
 instant timestamptz; destination text:=payload->>'url'; parsed_host text;
begin
 select a.relationship_id,b.user_id into strict home,partner from public.relationship_members a
 join public.relationship_members b on a.relationship_id=b.relationship_id and a.user_id<>b.user_id
 where a.user_id=actor;
 if op is distinct from 'create' then
 select * into old from public.gifts where id=target and relationship_id=home and
 (author_id=actor or (recipient_id=actor and not draft and unlock_at<=statement_timestamp())) for update;
 if not found then raise exception 'Unavailable'; end if;
 end if;
 if op in ('create','edit','delete') then
 if op<>'create' and old.author_id<>actor then raise exception 'Unavailable'; end if;
 if op='delete' then delete from public.gifts where id=target; return; end if;
 if destination<>'' then
 parsed_host:=substring(destination from '^https://([a-z0-9.-]+)/');
 if parsed_host is null or not exists(select from chapter_private.gift_hosts h where h.host=parsed_host)
 or destination ~ '[[:cntrl:]]' then raise exception 'Invalid destination'; end if;
 end if;
 instant:=coalesce((payload->>'unlock_at')::timestamptz,statement_timestamp());
 if op='create' then
 insert into public.gifts(id,relationship_id,author_id,recipient_id,title,description,message,category,url,theme,cover,occasion,draft,hidden,unlock_at)
 values(target,home,actor,partner,payload->>'title',payload->>'description',payload->>'message',payload->>'category',destination,
 (payload->>'theme')::smallint,(payload->>'cover')::smallint,(payload->>'occasion')::date,(payload->>'draft')::boolean,(payload->>'hidden')::boolean,instant);
 else
 -- Once available, a gift cannot be made secret again.
 if not old.draft and old.unlock_at<=clock_timestamp() then
 if (payload->>'draft')::boolean or instant>clock_timestamp() then raise exception 'Already delivered'; end if;
 instant:=old.unlock_at;
 end if;
 update public.gifts set title=payload->>'title',description=payload->>'description',message=payload->>'message',category=payload->>'category',
 url=destination,theme=(payload->>'theme')::smallint,cover=(payload->>'cover')::smallint,occasion=(payload->>'occasion')::date,
 draft=(payload->>'draft')::boolean,hidden=(payload->>'hidden')::boolean,unlock_at=instant,updated_at=clock_timestamp() where id=target;
 end if;
 return;
 end if;
 if old.draft or old.unlock_at>statement_timestamp() then raise exception 'Unavailable'; end if;
 case op
 when 'open' then
 if old.recipient_id<>actor then raise exception 'Recipient only'; end if;
 insert into public.gift_openings(gift_id) values(target) on conflict do nothing;
 when 'react' then
 if payload->>'value'='' then delete from public.gift_reactions where gift_id=target and user_id=actor;
 else insert into public.gift_reactions values(target,actor,payload->>'value')
 on conflict(gift_id,user_id) do update set reaction=excluded.reaction; end if;
 when 'comment' then insert into public.gift_comments(gift_id,user_id,body) values(target,actor,payload->>'value');
 when 'revise' then update public.gift_comments set body=payload->>'value' where id=(payload->>'comment')::uuid and gift_id=target and user_id=actor;
 if not found then raise exception 'Unavailable'; end if;
 when 'erase' then delete from public.gift_comments where id=(payload->>'comment')::uuid and gift_id=target and user_id=actor;
 if not found then raise exception 'Unavailable'; end if;
 else raise exception 'Invalid operation';
 end case;
end $$;
revoke all on function public.gift_shelf(),public.gift_write(text,uuid,jsonb) from public,anon;
grant execute on function public.gift_shelf(),public.gift_write(text,uuid,jsonb) to authenticated;
commit;
