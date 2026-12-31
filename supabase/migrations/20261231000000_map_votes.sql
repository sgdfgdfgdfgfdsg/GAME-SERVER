create table if not exists public.map_votes (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 80),
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 6),
  ends_at timestamptz not null,
  created_by text not null check (created_by ~ '^steam_[0-9]{17}$'),
  created_at timestamptz not null default now()
);
create index if not exists map_votes_created_idx on public.map_votes (created_at desc);

create table if not exists public.map_vote_ballots (
  vote_id uuid not null references public.map_votes(id) on delete cascade,
  steam_id64 text not null check (steam_id64 ~ '^[0-9]{17}$'),
  option_no smallint not null check (option_no between 1 and 6),
  created_at timestamptz not null default now(),
  primary key (vote_id, steam_id64)
);

alter table public.map_votes enable row level security;
alter table public.map_vote_ballots enable row level security;
revoke all on table public.map_votes, public.map_vote_ballots from anon, authenticated;
grant all on table public.map_votes, public.map_vote_ballots to service_role;

-- One ballot per Steam account, only while the vote is open. Locks the vote so closing it cannot race a ballot.
create or replace function public.cast_map_vote(p_vote_id uuid, p_steam_id64 text, p_option smallint)
returns text language plpgsql security definer set search_path = '' as $$
declare v public.map_votes%rowtype; n integer;
begin
  select * into v from public.map_votes where id = p_vote_id for share;
  if not found then return 'not_found'; end if;
  if v.ends_at <= now() then return 'closed'; end if;
  if p_option < 1 or p_option > jsonb_array_length(v.options) then return 'bad_option'; end if;
  insert into public.map_vote_ballots (vote_id, steam_id64, option_no)
  values (p_vote_id, p_steam_id64, p_option) on conflict do nothing;
  get diagnostics n = row_count;
  return case when n = 1 then 'ok' else 'already_voted' end;
end $$;

create or replace function public.map_vote_tally(p_vote_id uuid)
returns table(option_no smallint, votes bigint) language sql stable security definer set search_path = '' as $$
  select b.option_no, count(*) from public.map_vote_ballots b where b.vote_id = p_vote_id group by b.option_no
$$;

revoke all on function public.cast_map_vote(uuid, text, smallint), public.map_vote_tally(uuid) from public, anon, authenticated;
grant execute on function public.cast_map_vote(uuid, text, smallint), public.map_vote_tally(uuid) to service_role;
