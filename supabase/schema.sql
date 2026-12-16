begin;
create table if not exists public.quest_players (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null default 1 check (revision > 0),
  player jsonb not null check (jsonb_typeof(player) = 'object' and octet_length(player::text) <= 3000000)
);
-- Older installs may have player data but no revision counter.
alter table public.quest_players add column if not exists revision bigint not null default 1 check (revision > 0);
alter table public.quest_players enable row level security;
revoke all on public.quest_players from anon, authenticated, public;
grant select, insert on public.quest_players to authenticated;
grant update (revision, player) on public.quest_players to authenticated;
drop policy if exists own_player on public.quest_players;
create policy own_player on public.quest_players for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
notify pgrst, 'reload schema';
commit;
