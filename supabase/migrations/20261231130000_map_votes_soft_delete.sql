-- Deleted votes are kept (ballots can be restored) and only the newest vote ever accepts ballots.
alter table public.map_votes add column if not exists deleted_at timestamptz;

create or replace function public.cast_map_vote(p_vote_id uuid, p_steam_id64 text, p_option smallint)
returns text language plpgsql security definer set search_path = '' as $$
declare v public.map_votes%rowtype; n integer;
begin
  select * into v from public.map_votes where id = p_vote_id for share;
  if not found or v.deleted_at is not null then return 'not_found'; end if;
  if v.ends_at <= now() or exists (select 1 from public.map_votes m where m.created_at > v.created_at) then return 'closed'; end if;
  if p_option < 1 or p_option > jsonb_array_length(v.options) then return 'bad_option'; end if;
  insert into public.map_vote_ballots (vote_id, steam_id64, option_no)
  values (p_vote_id, p_steam_id64, p_option) on conflict do nothing;
  get diagnostics n = row_count;
  return case when n = 1 then 'ok' else 'already_voted' end;
end $$;

revoke all on function public.cast_map_vote(uuid, text, smallint) from public, anon, authenticated;
grant execute on function public.cast_map_vote(uuid, text, smallint) to service_role;
