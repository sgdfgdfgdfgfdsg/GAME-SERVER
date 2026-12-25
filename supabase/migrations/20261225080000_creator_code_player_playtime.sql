alter table public.rust_stats_lifetime
  add column if not exists first_seen_at timestamptz;

-- Recover the earliest known server visit from ingested Rust stats events.
update public.rust_stats_lifetime lifetime
set first_seen_at = (
  select min(events.received_at)
  from public.rust_stats_events events
  where events.steam_id64 = lifetime.steam_id64
)
where lifetime.first_seen_at is null
  and exists (
    select 1 from public.rust_stats_events events
    where events.steam_id64 = lifetime.steam_id64
  );

alter table public.rust_stats_lifetime
  alter column first_seen_at set default now();
