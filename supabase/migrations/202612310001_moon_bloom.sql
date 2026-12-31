begin;
alter table public.relationships alter column relationship_name set default 'Moon & Bloom';
update public.relationships set relationship_name = 'Moon & Bloom'
where relationship_name = 'Chapter 18';
commit;
