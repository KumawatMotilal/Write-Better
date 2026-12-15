-- Run after schema.sql. These RPCs are callable only by the server's service role.
begin;
create schema if not exists quest_private;
revoke all on schema quest_private from public,anon,authenticated;
create table if not exists quest_private.usage (
  day date not null,
  actor text not null,
  tokens bigint not null default 0 check(tokens>=0),
  calls integer not null default 0,
  primary key(day,actor)
);
create table if not exists quest_private.holds (
  id uuid primary key default gen_random_uuid(),
  day date not null,
  actor text not null,
  amount integer not null check(amount>0)
);
revoke all on all tables in schema quest_private from public,anon,authenticated;

-- Serialize only the short accounting transactions. No lock spans model inference.
create or replace function public.quest_budget(
  who text, personal_cap integer, site_cap integer, reserve_tokens integer default 0,
  hold_id uuid default null, actual integer default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  today date := (now() at time zone 'Asia/Kolkata')::date;
  mine bigint; total bigint; available bigint; ticket uuid;
  held quest_private.holds%rowtype;
begin
  if who is null or personal_cap<1 or site_cap<1 or reserve_tokens<0 then
    raise exception 'Invalid budget';
  end if;
  perform pg_advisory_xact_lock(82943012);
  if hold_id is not null then
    delete from quest_private.holds where id=hold_id and actor=who returning * into held;
    if found then
      update quest_private.usage set tokens=tokens-held.amount+greatest(0,coalesce(actual,held.amount)),
        calls=calls+case when actual=0 then 0 else 1 end
      where day=held.day and actor=who;
    end if;
  end if;
  select coalesce(sum(tokens) filter(where actor=who),0),coalesce(sum(tokens),0)
    into mine,total from quest_private.usage where day=today;
  available:=greatest(0,least(personal_cap-mine,site_cap-total));
  if reserve_tokens>0 and available>=reserve_tokens then
    insert into quest_private.usage(day,actor,tokens) values(today,who,reserve_tokens)
      on conflict(day,actor) do update set tokens=quest_private.usage.tokens+excluded.tokens;
    insert into quest_private.holds(day,actor,amount) values(today,who,reserve_tokens) returning id into ticket;
    available:=available-reserve_tokens;
    delete from quest_private.holds where day<today-1;
    delete from quest_private.usage where day<today-30;
  end if;
  return jsonb_build_object('remaining',available,'limit',personal_cap,'ticket',ticket,
    'resetAt',(today+1)::timestamp at time zone 'Asia/Kolkata');
end $$;

create or replace function public.quest_dashboard(page_number integer default 0, search_term text default '')
returns jsonb language sql stable security definer set search_path='' as $$
  with d as (select (now() at time zone 'Asia/Kolkata')::date as today),
  usage_today as (select * from quest_private.usage,d where day=today),
  accounts as (select u.id,u.email,u.created_at,u.last_sign_in_at,u.email_confirmed_at
    from auth.users u where u.deleted_at is null and not coalesce(u.is_anonymous,false)),
  matches as (select * from accounts where position(lower(left(search_term,100)) in lower(email))>0),
  rows as (
    select m.email,m.created_at as joined,m.last_sign_in_at as last_login,
      m.email_confirmed_at is not null as verified,p.user_id is not null as started,
      coalesce(left(p.player#>>'{game,name}',22),'') as name,
      coalesce(left(p.player#>>'{game,xp}',12),'0') as xp,coalesce(t.tokens,0) as tokens
    from matches m left join public.quest_players p on p.user_id=m.id
    left join usage_today t on t.actor='user:'||m.id::text
    order by m.created_at desc,m.id limit 20 offset greatest(0,page_number)*20
  )
  select jsonb_build_object(
    'accounts',(select count(*) from accounts),
    'verified',(select count(*) from accounts where email_confirmed_at is not null),
    'today',(select count(*) from accounts,d where (created_at at time zone 'Asia/Kolkata')::date=today),
    'guests',(select count(*) from usage_today where actor like 'guest:%' and tokens>0),
    'tokens',(select coalesce(sum(tokens),0) from usage_today),
    'calls',(select coalesce(sum(calls),0) from usage_today),
    'matches',(select count(*) from matches),
    'users',coalesce((select jsonb_agg(rows) from rows),'[]'::jsonb))
$$;
revoke all on function public.quest_budget(text,integer,integer,integer,uuid,integer), public.quest_dashboard(integer,text) from public,anon,authenticated;
grant execute on function public.quest_budget(text,integer,integer,integer,uuid,integer), public.quest_dashboard(integer,text) to service_role;
commit;
