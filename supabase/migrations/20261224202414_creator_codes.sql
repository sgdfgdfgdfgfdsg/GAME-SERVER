create table if not exists public.creator_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null check (code = upper(btrim(code)) and code ~ '^[A-Z0-9_]{2,24}$'),
  author_name text not null check (char_length(btrim(author_name)) between 1 and 64 and author_name !~ '[<>[:cntrl:]]'),
  author_type text not null check (author_type in ('admin', 'creator')),
  is_active boolean not null default true,
  created_by text not null check (created_by ~ '^steam_[0-9]{17}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create unique index if not exists creator_codes_active_code_uidx
  on public.creator_codes (code) where deleted_at is null;
create index if not exists creator_codes_active_created_idx
  on public.creator_codes (is_active, created_at desc) where deleted_at is null;

create table if not exists public.creator_code_activations (
  id bigint generated always as identity primary key,
  creator_code_id uuid not null references public.creator_codes(id) on delete restrict,
  steam_id64 text not null check (steam_id64 ~ '^[0-9]{17}$'),
  player_name text not null check (char_length(btrim(player_name)) between 1 and 64 and player_name !~ '[<>[:cntrl:]]'),
  activated_at timestamptz not null default now(),
  telegram_status text not null default 'pending' check (telegram_status in ('pending', 'sending', 'sent')),
  telegram_attempts integer not null default 0 check (telegram_attempts >= 0),
  telegram_next_attempt_at timestamptz not null default now(),
  telegram_claimed_at timestamptz,
  telegram_sent_at timestamptz,
  telegram_last_error text,
  constraint creator_code_activations_one_per_steam unique (steam_id64)
);

create index if not exists creator_code_activations_code_date_idx
  on public.creator_code_activations (creator_code_id, activated_at desc);
create index if not exists creator_code_activations_telegram_queue_idx
  on public.creator_code_activations (telegram_next_attempt_at, activated_at)
  where telegram_status in ('pending', 'sending');

alter table public.creator_codes enable row level security;
alter table public.creator_code_activations enable row level security;
revoke all on table public.creator_codes, public.creator_code_activations from anon, authenticated;
grant all on table public.creator_codes, public.creator_code_activations to service_role;
grant usage, select on sequence public.creator_code_activations_id_seq to service_role;

create or replace function public.activate_creator_code(
  p_code text,
  p_steam_id64 text,
  p_player_name text
)
returns table(result_status text, result_author_name text, result_author_type text, result_activation_id bigint)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code public.creator_codes%rowtype;
  v_activation_id bigint;
  v_existing public.creator_code_activations%rowtype;
  v_player_name text;
begin
  if p_steam_id64 is null or p_steam_id64 !~ '^[0-9]{17}$'
     or p_code is null or p_code !~* '^[A-Z0-9_]{2,24}$' then
    raise exception 'creator_code_input_invalid' using errcode = '22023';
  end if;

  v_player_name := left(regexp_replace(btrim(coalesce(p_player_name, '')), '[<>[:cntrl:]]', '', 'g'), 64);
  if v_player_name = '' then v_player_name := 'Unknown player'; end if;

  select * into v_code
  from public.creator_codes
  where code = upper(btrim(p_code)) and deleted_at is null
  for share;

  if not found then
    return query select 'code_not_found'::text, null::text, null::text, null::bigint;
    return;
  end if;

  if not v_code.is_active then
    return query select 'code_inactive'::text, v_code.author_name, v_code.author_type, null::bigint;
    return;
  end if;

  insert into public.creator_code_activations (creator_code_id, steam_id64, player_name)
  values (v_code.id, p_steam_id64, v_player_name)
  on conflict (steam_id64) do nothing
  returning id into v_activation_id;

  if v_activation_id is not null then
    return query select 'activated'::text, v_code.author_name, v_code.author_type, v_activation_id;
    return;
  end if;

  select * into v_existing
  from public.creator_code_activations
  where steam_id64 = p_steam_id64;

  if v_existing.creator_code_id = v_code.id then
    return query select 'already_activated_same_code'::text, v_code.author_name, v_code.author_type, v_existing.id;
  else
    return query
    select 'already_activated'::text, c.author_name, c.author_type, v_existing.id
    from public.creator_codes c
    where c.id = v_existing.creator_code_id;
  end if;
end;
$$;

create or replace function public.claim_creator_code_telegram_jobs(p_limit integer default 10)
returns table(
  result_id bigint,
  result_code text,
  result_author_name text,
  result_author_type text,
  result_steam_id64 text,
  result_player_name text,
  result_activated_at timestamptz,
  result_attempts integer
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
  with candidates as (
    select a.id
    from public.creator_code_activations a
    where (a.telegram_status = 'pending' and a.telegram_next_attempt_at <= now())
       or (a.telegram_status = 'sending' and a.telegram_claimed_at < now() - interval '5 minutes')
    order by a.activated_at asc
    for update skip locked
    limit greatest(1, least(coalesce(p_limit, 10), 50))
  ),
  claimed as (
    update public.creator_code_activations a
    set telegram_status = 'sending',
        telegram_claimed_at = now(),
        telegram_attempts = a.telegram_attempts + 1
    from candidates c
    where a.id = c.id
    returning a.id, a.creator_code_id, a.steam_id64, a.player_name, a.activated_at, a.telegram_attempts
  )
  select cl.id, cc.code, cc.author_name, cc.author_type,
         cl.steam_id64, cl.player_name, cl.activated_at, cl.telegram_attempts
  from claimed cl
  join public.creator_codes cc on cc.id = cl.creator_code_id
  order by cl.activated_at asc;
end;
$$;

revoke all on function public.activate_creator_code(text, text, text) from public, anon, authenticated;
grant execute on function public.activate_creator_code(text, text, text) to service_role;
revoke all on function public.claim_creator_code_telegram_jobs(integer) from public, anon, authenticated;
grant execute on function public.claim_creator_code_telegram_jobs(integer) to service_role;
