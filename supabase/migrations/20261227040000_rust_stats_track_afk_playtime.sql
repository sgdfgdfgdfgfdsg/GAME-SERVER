-- Track total, AFK and active playtime separately.
-- Activity rewards must use active seconds only; legacy batches without the new
-- counter retain their previous behavior until the updated Carbon plugin is installed.
do $$
declare
  v_definition text;
  v_old text;
  v_new text;
begin
  v_definition := pg_get_functiondef('public.merge_rust_player_stats(jsonb,jsonb,jsonb)'::regprocedure);
  if position('''afkSeconds''' in v_definition) = 0 then
    v_old := '''playtimeSeconds'',''sessions''';
    v_new := '''playtimeSeconds'',''afkSeconds'',''activePlaytimeSeconds'',''sessions''';
    if position(v_old in v_definition) = 0 then
      raise exception 'expected playtime fields were not found in merge_rust_player_stats';
    end if;
    v_definition := replace(v_definition, v_old, v_new);
    execute v_definition;
  end if;

  v_definition := pg_get_functiondef('public.ingest_rust_stats_event(text,text,jsonb,jsonb)'::regprocedure);
  v_old := 'v_delta := greatest(0,coalesce((v_add->>''activePlaytimeSeconds'')::integer,(v_add->>''playtimeSeconds'')::integer,0));';
  v_new := 'v_delta := greatest(0,coalesce((v_add->>''playtimeSeconds'')::integer,0)-coalesce((v_add->>''afkSeconds'')::integer,0));';
  if position(v_new in v_definition) = 0 then
    if position(v_old in v_definition) > 0 then
      v_definition := replace(v_definition, v_old, v_new);
    else
      v_old := 'v_delta := greatest(0,coalesce((v_add->>''playtimeSeconds'')::integer,0));';
      if position(v_old in v_definition) = 0 then
        raise exception 'expected playtime reward calculation was not found in ingest_rust_stats_event';
      end if;
      v_definition := replace(v_definition, v_old, v_new);
    end if;
    execute v_definition;
  end if;
end $$;
