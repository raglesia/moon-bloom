begin;
set local search_path=bloom,pg_catalog;
create table website_uploads(
 id uuid primary key, gift uuid not null references public.gifts on delete cascade,
 creator uuid not null references public.profiles, reserved bigint not null check(reserved between 0 and 83886080),
 status text not null check(status in ('reserved','processing','approved','failed','revoked')),
 expires timestamptz not null, unique(id,gift));
create table website_versions(
 id uuid primary key, gift uuid not null, ordinal int not null check(ordinal>0),
 host text unique not null, created_at timestamptz not null default statement_timestamp(),
 metadata jsonb not null, foreign key(id,gift) references website_uploads(id,gift) on delete cascade,
 unique(gift,ordinal),unique(gift,id));
create table website_files(
 version uuid references website_versions on delete cascade,path text,mime text not null,
 digest text not null check(digest ~ '^[a-f0-9]{64}$$'), bytes int not null check(bytes between 0 and 10485760),
 primary key(version,path));
create table website_active(gift uuid primary key,version uuid not null,
 foreign key(gift,version) references website_versions(gift,id) on delete cascade);
create table website_grants(
 digest bytea primary key check(octet_length(digest)=32), version uuid not null references website_versions on delete cascade,
 viewer uuid not null references public.profiles, preview boolean not null, exchanged boolean not null,expires timestamptz not null);
create index grant_expiry on website_grants(expires);
create index website_quota on website_uploads(creator,status);
do $$ declare t text;begin
 foreach t in array array['website_grants','website_uploads','website_versions','website_files','website_active'] loop
 execute format('alter table bloom.%I enable row level security',t);
 execute format('revoke all on bloom.%I from public,anon,authenticated,bloom_backend',t);
 end loop;end $$;
create function website_allowed(v uuid, member_id uuid, creator_preview boolean) returns boolean
language sql stable security definer set search_path=pg_catalog as $$
 select exists(select from bloom.website_versions w join bloom.website_uploads u on u.id=w.id
 join public.gifts g on g.id=w.gift join public.relationship_members m on m.relationship_id=g.relationship_id
 where w.id=v and m.user_id=member_id and u.creator=g.author_id and u.status='approved'
 and exists(select from bloom.website_files f where f.version=v and path='index.html')
 and ((creator_preview and member_id=g.author_id) or
 (not creator_preview and member_id in(g.author_id,g.recipient_id) and not g.draft and g.unlock_at<=statement_timestamp()
 and exists(select from bloom.website_active a where a.gift=g.id and a.version=v))));
$$;
revoke all on function website_allowed(uuid,uuid,boolean) from public,anon,authenticated,bloom_backend;
-- Private service operations. Leave ungranted until dedicated principals are provisioned.
create function website_reserve(g uuid) returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare actor_id uuid:=bloom.actor(); ticket uuid:=gen_random_uuid();
begin
 perform 1 from public.profiles where id=actor_id for update;
 if not exists(select from public.gifts where id=g and author_id=actor_id and bloom.in_home(relationship_id))
 then raise exception 'Unavailable';end if;
 update bloom.website_uploads set status='failed',reserved=0 where creator=actor_id and status in ('processing','reserved') and expires<=statement_timestamp();
 if (select count(*) from bloom.website_uploads where gift=g and status in ('processing','reserved','approved'))>=3
 or (select coalesce(sum(reserved),0) from bloom.website_uploads where creator=actor_id)+83886080>251658240
 then raise exception 'Website limit reached';end if;
 insert into bloom.website_uploads values(ticket,g,actor_id,83886080,'reserved',statement_timestamp()+interval '15 minutes');
 return ticket;
end $$;
create function website_publish(v uuid,h text,meta jsonb,manifest jsonb) returns void language plpgsql security definer set search_path=pg_catalog as $$
declare job bloom.website_uploads; total bigint;
begin
 select * into strict job from bloom.website_uploads where id=v for update;
 if job.status='approved' then return;end if;
 if job.status not in ('reserved','processing') or job.expires<=statement_timestamp() or jsonb_array_length(manifest) not between 1 and 500
 then raise exception 'Invalid publication';end if;
 perform 1 from public.gifts where id=job.gift and author_id=job.creator for update;
 if not found then raise exception 'Unavailable';end if;
 insert into bloom.website_versions select v,job.gift,coalesce(max(ordinal),0)+1,h,statement_timestamp(),meta from bloom.website_versions where gift=job.gift;
 insert into bloom.website_files select v,f.path,f.mime,f.digest,f.bytes from jsonb_to_recordset(manifest) f(path text,mime text,digest text,bytes int);
 select sum(bytes) into total from bloom.website_files where version=v;
 if total>job.reserved or not exists(select from bloom.website_files where version=v and path='index.html' and mime='text/html')
 then raise exception 'Manifest mismatch';end if;
 update bloom.website_uploads set reserved=total,status='approved' where id=v;
end $$;
create function website_issue(v uuid,creator_preview boolean,t bytea) returns text language plpgsql security definer set search_path=pg_catalog as $$
declare m uuid:=bloom.actor();
begin
 if not bloom.website_allowed(v,m,creator_preview) then raise exception 'Unavailable';end if;
 insert into bloom.website_grants values(t,v,m,creator_preview,false,statement_timestamp()+interval '30 seconds');
 return (select host from bloom.website_versions where id=v);
end $$;
revoke all on function website_issue(uuid,boolean,bytea),website_reserve(uuid),website_publish(uuid,text,jsonb,jsonb) from public,anon,authenticated,bloom_backend;
create function website_exchange(h text,t bytea,s bytea) returns boolean language plpgsql security definer set search_path=pg_catalog as $$
begin
 update bloom.website_grants x set digest=s,exchanged=true,expires=statement_timestamp()+interval '5 minutes'
 from bloom.website_versions w where x.digest=t and not x.exchanged and x.expires>statement_timestamp()
 and w.id=x.version and w.host=h and bloom.website_allowed(x.version,x.viewer,x.preview);
 return found;
end $$;
create function website_asset(h text,s bytea,p text) returns table(key text,mime text)
language sql stable security definer set search_path=pg_catalog as $$
 select 'approved/'||w.id||'/'||f.digest,f.mime from bloom.website_grants x
 join bloom.website_versions w on w.id=x.version join bloom.website_files f on f.version=w.id
 where x.digest=s and x.exchanged and x.expires>statement_timestamp() and w.host=h and f.path=p
 and bloom.website_allowed(w.id,x.viewer,x.preview);
$$;
create function website_switch(g uuid,v uuid,confirmed boolean) returns void language plpgsql security definer set search_path=pg_catalog as $$
declare item public.gifts;
begin
 select * into strict item from public.gifts where id=g and author_id=bloom.actor() for update;
 if not exists(select from bloom.website_versions where id=v and gift=g)
 or not bloom.website_allowed(v,item.author_id,true)
 or (not item.draft and item.unlock_at<=statement_timestamp() and confirmed is not true) then raise exception 'Unavailable';end if;
 insert into bloom.website_active values(g,v) on conflict(gift) do update set version=excluded.version;
end $$;
revoke all on function website_exchange(text,bytea,bytea),website_asset(text,bytea,text),website_switch(uuid,uuid,boolean) from public,anon,authenticated,bloom_backend;
create function website_invalidate() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin delete from bloom.website_grants where version=old.version;return old;end $$;
create trigger website_revoke after update or delete on website_active for each row execute function website_invalidate();
alter table notifications add column gift uuid references public.gifts on delete cascade,
 add column gift_event uuid,drop constraint notifications_kind_check,
 add constraint notifications_kind_check check(kind in ('post','reaction','comment','reply','comment reaction','gift','opened','gift reaction','gift comment'));
create unique index gift_event_once on notifications(owner_id,gift,kind,gift_event) where gift is not null;
create policy released_alerts on notifications as restrictive to bloom_backend using(gift is null or
 (created_at<=statement_timestamp() and gift in(select d.id from bloom.delivered(home) d)));
create function gift_alert() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare g public.gifts;actor uuid; k text; event_id uuid; stamp timestamptz:=statement_timestamp();
begin
 if tg_table_name='gifts' then
 g:=new;
 if g.draft then delete from bloom.notifications where gift=g.id;return new;end if;
 actor:=g.author_id;k:='gift';stamp:=greatest(stamp,g.unlock_at);
 if tg_op='UPDATE' and not old.draft and old.unlock_at=g.unlock_at then return new;end if;
 else
 select * into strict g from public.gifts where id=new.gift_id;
 if g.draft or g.unlock_at>stamp then return new;end if;
 if tg_table_name='gift_openings' then actor:=g.recipient_id;k:='opened';
 elsif tg_table_name='gift_comments' then actor:=new.user_id;k:='gift comment';event_id:=new.id;
 else actor:=new.user_id;k:='gift reaction';end if;
 end if;
 insert into bloom.notifications(home,owner_id,sender,gift,kind,gift_event,created_at)
 values(g.relationship_id,case when actor=g.author_id then g.recipient_id else g.author_id end,actor,g.id,k,coalesce(event_id,g.id),stamp)
 on conflict(owner_id,gift,kind,gift_event) where gift is not null do update set created_at=excluded.created_at where excluded.kind='gift';
 return new;
end $$;
create trigger gift_release after insert or update of draft,unlock_at on public.gifts for each row execute function gift_alert();
create trigger gift_opened after insert on public.gift_openings for each row execute function gift_alert();
create trigger gift_reacted after insert or update on public.gift_reactions for each row execute function gift_alert();
create trigger gift_commented after insert on public.gift_comments for each row execute function gift_alert();
revoke all on function gift_alert(),website_invalidate() from public,anon,authenticated;
commit;
