begin;
create table if not exists public.quest_analytics (
  id smallint primary key check (id=1),
  measurement_id text not null check (measurement_id='' or measurement_id ~ '^G-[A-Z0-9]{6,16}$')
);
alter table public.quest_analytics enable row level security;
revoke all on public.quest_analytics from public, anon, authenticated;
grant select,insert,update on public.quest_analytics to service_role;
notify pgrst, 'reload schema';
commit;