alter table public.creator_code_activations
  add column if not exists code_snapshot text,
  add column if not exists author_name_snapshot text,
  add column if not exists author_type_snapshot text;

update public.creator_code_activations a
set code_snapshot = c.code,
    author_name_snapshot = c.author_name,
    author_type_snapshot = c.author_type
from public.creator_codes c
where c.id = a.creator_code_id
  and (a.code_snapshot is null or a.author_name_snapshot is null or a.author_type_snapshot is null);

alter table public.creator_code_activations
  alter column code_snapshot set not null,
  alter column author_name_snapshot set not null,
  alter column author_type_snapshot set not null;

alter table public.creator_code_activations
  add constraint creator_code_activations_code_snapshot_check
    check (code_snapshot ~ '^[A-Z0-9_]{2,24}$'),
  add constraint creator_code_activations_author_type_snapshot_check
    check (author_type_snapshot in ('admin', 'creator')),
  add constraint creator_code_activations_author_name_snapshot_check
    check (char_length(btrim(author_name_snapshot)) between 1 and 64 and author_name_snapshot !~ '[<>[:cntrl:]]');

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

  insert into public.creator_code_activations (
    creator_code_id, steam_id64, player_name,
    code_snapshot, author_name_snapshot, author_type_snapshot
  )
  values (
    v_code.id, p_steam_id64, v_player_name,
    v_code.code, v_code.author_name, v_code.author_type
  )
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
    return query select 'already_activated_same_code'::text, v_existing.author_name_snapshot, v_existing.author_type_snapshot, v_existing.id;
  else
    return query
    select 'already_activated'::text, v_existing.author_name_snapshot, v_existing.author_type_snapshot, v_existing.id;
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
    returning a.id, a.code_snapshot, a.author_name_snapshot, a.author_type_snapshot,
              a.steam_id64, a.player_name, a.activated_at, a.telegram_attempts
  )
  select cl.id, cl.code_snapshot, cl.author_name_snapshot, cl.author_type_snapshot,
         cl.steam_id64, cl.player_name, cl.activated_at, cl.telegram_attempts
  from claimed cl
  order by cl.activated_at asc;
end;
$$;
