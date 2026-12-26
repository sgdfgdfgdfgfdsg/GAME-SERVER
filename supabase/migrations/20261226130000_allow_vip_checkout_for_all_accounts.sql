-- Allow every eligible Steam account to create a VIP checkout, including accounts
-- whose previous VIP entitlement was suspended. Payment, idempotency, pending-order,
-- permanent-VIP, and delivery-state checks remain enforced.
create or replace function public.reserve_vip_order(
 p_user_id uuid,p_steam_id64 text,p_display_name text,p_order_id text,p_idempotency_key text,p_request_hash text,p_promo_code text,
 p_list_amount numeric,p_amount numeric,p_expires_at timestamptz,p_terms_version text,p_now timestamptz default clock_timestamp()
) returns jsonb language plpgsql security invoker set search_path=public as $$
declare v_existing public.payment_idempotency%rowtype; v_lock public.checkout_locks%rowtype; v_promo public.promo_codes%rowtype;
 v_entitlement public.entitlements%rowtype; v_payload jsonb; v_used integer; v_max integer;
begin
 if p_user_id is null or p_steam_id64 !~ '^7656119[0-9]{10}$' or p_order_id is null or p_order_id !~ '^[0-9a-f-]{36}$'
  or p_idempotency_key is null or p_idempotency_key !~ '^[0-9a-f]{64}$' or p_request_hash is null or p_request_hash !~ '^[0-9a-f]{64}$'
  or p_list_amount is null or p_list_amount<1 or p_amount is null or p_amount<1 or p_amount>p_list_amount
  or p_expires_at is null or p_expires_at<=p_now or p_terms_version is null or length(p_terms_version)>80 or p_now is null
 then raise exception 'invalid_vip_order_arguments'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_user_id::text,0));
 if not exists(select 1 from public.app_users where id=p_user_id and steam_id64=p_steam_id64) then raise exception 'supabase_user_not_found'; end if;
 select * into v_existing from public.payment_idempotency where idempotency_key=p_idempotency_key for update;
 if found then
  if v_existing.user_id<>p_user_id or v_existing.request_hash<>p_request_hash then return jsonb_build_object('error','idempotency_conflict'); end if;
  return jsonb_build_object('existing',true,'orderId',v_existing.order_id,'status',v_existing.status,'redirectUrl',v_existing.redirect_url,'amount',coalesce((v_existing.payload->>'amount')::numeric,0));
 end if;
 select * into v_entitlement from public.entitlements where user_id=p_user_id and entitlement_type='vip' order by expires_at desc nulls last,updated_at desc limit 1 for update;
 if found then
  if v_entitlement.status='grant_pending' then return jsonb_build_object('error','vip_delivery_pending'); end if;
  if coalesce((v_entitlement.payload->>'permanent')::boolean,false) and v_entitlement.status in ('active','grant_pending') then return jsonb_build_object('error','vip_permanent'); end if;
 end if;
 select * into v_lock from public.checkout_locks where user_id=p_user_id for update;
 if found and v_lock.expires_at>p_now and v_lock.status in ('creating','pending') then return jsonb_build_object('error','payment_already_pending'); end if;
 if p_promo_code is not null and p_promo_code<>'' then
  select * into v_promo from public.promo_codes where code_normalized=p_promo_code for update;
  if not found then return jsonb_build_object('error','promo_not_found'); end if;
  v_payload:=coalesce(v_promo.payload,'{}'::jsonb);
  if v_promo.status<>'active' or coalesce((v_payload->>'active')::boolean,true)=false then return jsonb_build_object('error','promo_inactive'); end if;
  if v_promo.expires_at is not null and v_promo.expires_at<=p_now then return jsonb_build_object('error','promo_expired'); end if;
  v_used:=greatest(0,coalesce((v_payload->>'usedCount')::integer,0)); v_max:=greatest(0,coalesce((v_payload->>'maxUses')::integer,0));
  if v_used>=v_max then return jsonb_build_object('error','promo_used_up'); end if;
  update public.promo_codes set payload=v_payload||jsonb_build_object('usedCount',v_used+1,'updatedAt',p_now),updated_at=p_now where id=v_promo.id;
 end if;
 insert into public.orders(id,user_id,status,product_type,amount,currency,expires_at,payload,created_at,updated_at)
 values(p_order_id,p_user_id,'creating','vip_queue_pass_10d',p_amount,'RUB',p_expires_at,
  jsonb_build_object('steamId64',p_steam_id64,'displayName',left(coalesce(p_display_name,'Rusty.Lub Player'),64),'product','vip_queue_pass_10d',
   'termsAcceptance',jsonb_build_object('version',p_terms_version,'acceptedAt',p_now,'method','vip_checkout_checkbox'),
   'promoCode',nullif(p_promo_code,''),'listAmount',case when nullif(p_promo_code,'') is null then null else p_list_amount end),p_now,p_now);
 insert into public.payment_idempotency(idempotency_key,user_id,order_id,request_hash,status,payload,created_at,updated_at)
 values(p_idempotency_key,p_user_id,p_order_id,p_request_hash,'creating',jsonb_build_object('amount',p_amount),p_now,p_now);
 insert into public.checkout_locks(user_id,order_id,status,expires_at,updated_at) values(p_user_id,p_order_id,'creating',p_expires_at,p_now)
 on conflict(user_id) do update set order_id=excluded.order_id,status=excluded.status,expires_at=excluded.expires_at,updated_at=excluded.updated_at;
 return jsonb_build_object('existing',false,'orderId',p_order_id,'status','creating','amount',p_amount);
end; $$;
