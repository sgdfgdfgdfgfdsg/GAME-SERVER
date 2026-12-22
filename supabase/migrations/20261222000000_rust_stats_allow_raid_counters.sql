-- Allow the raid counters sent by RustyLubPlayerStats v2.2.0 (the batch was rejected with invalid_stats_key).
CREATE OR REPLACE FUNCTION public.merge_rust_player_stats(p_existing jsonb, p_add jsonb, p_max jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
declare
  v_result jsonb := coalesce(p_existing, '{}'::jsonb);
  v_item record;
  v_allowed_sum text[] := array[
    'kills','deaths','pvpKills','playtimeSeconds','sessions','resourcesGathered','suicides','headshots','wounds',
    'bulletsFired','bulletsHit','competitiveKills','selfWounds','oilrigKills','oilrigDeaths','divingKills','subKills',
    'wood','stones','metalOre','sulfurOre','hqmOre','leather','animalFat','boneFragments','cloth','blocksPlaced',
    'upgrades','deployablesPlaced','doorsPlaced','wiringMeters','pipingMeters','hoseMeters','c4Thrown','satchelsThrown',
    'hvRocketsLaunched','rocketsLaunched','rocketsHitBaseOnline','rocketsHitBaseOffline','explosivesThrown','cratesLooted',
    'barrelsBroken','cratesFreed','fishGutted','yellowBerry','redBerry','blueBerry','greenBerry','whiteBerry','mushroom',
    'pumpkin','corn','potato','wheat','flowers','eggs','plantsHarvested','purchases','sales','itemsBought','itemsSpent',
    'itemsSold','itemsReceived','customers','uniqueCustomers','dronePurchases','vendingPurchases','scrapWageredWheel',
    'scrapWonWheel','scrapWageredSlots','scrapWonSlots','barrelScrap','crateScrap','recyclerScrap','itemsDropped',
    'missionsStarted','missionsCompleted','subsDestroyed','boatsDestroyed','swimmingSeconds','boatingSeconds',
    'flyingSeconds','monumentSeconds','drivingSeconds','animalKills','npcKills','heliKills','bradleyKills',
    'airdropsLooted','fishCaught','itemsCrafted','raidBlocksDestroyed','raidDoorsDestroyed'
  ];
  v_number numeric;
  v_old numeric;
begin
  for v_item in select key, value from jsonb_each(coalesce(p_add, '{}'::jsonb)) loop
    if not (v_item.key = any(v_allowed_sum)) then
      raise exception 'invalid_stats_key';
    end if;
    if jsonb_typeof(v_item.value) <> 'number' then raise exception 'invalid_stats_value'; end if;
    v_number := (v_item.value #>> '{}')::numeric;
    if v_number < 0 or v_number > 100000000 or trunc(v_number) <> v_number then
      raise exception 'invalid_stats_value';
    end if;
    v_old := coalesce((v_result ->> v_item.key)::numeric, 0);
    v_result := jsonb_set(v_result, array[v_item.key], to_jsonb(v_old + v_number), true);
  end loop;
  for v_item in select key, value from jsonb_each(coalesce(p_max, '{}'::jsonb)) loop
    if v_item.key <> 'longestKill' or jsonb_typeof(v_item.value) <> 'number' then
      raise exception 'invalid_stats_max_key';
    end if;
    v_number := (v_item.value #>> '{}')::numeric;
    if v_number < 0 or v_number > 100000 or trunc(v_number) <> v_number then
      raise exception 'invalid_stats_max_value';
    end if;
    v_old := coalesce((v_result ->> v_item.key)::numeric, 0);
    v_result := jsonb_set(v_result, array[v_item.key], to_jsonb(greatest(v_old, v_number)), true);
  end loop;
  return v_result;
end;
$function$;
