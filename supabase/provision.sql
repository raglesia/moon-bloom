-- Run once as database administrator. Replace both UUID placeholders and names.
begin;
insert into public.relationships default values;
insert into public.profiles(id,display_name) values ('FIRST_UUID','Alex'),('SECOND_UUID','Sam');
insert into public.relationship_members(relationship_id,user_id,slot)
select r.id,p.id,row_number() over(order by p.id) from public.relationships r cross join public.profiles p where p.id in ('FIRST_UUID','SECOND_UUID');
insert into public.user_preferences(user_id) select user_id from public.relationship_members;
commit;
