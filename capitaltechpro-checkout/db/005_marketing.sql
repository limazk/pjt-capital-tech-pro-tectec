-- Sandbox only. Apply after 001–004.
begin;
create table public.ct_coupons(
 code text primary key check(code ~ '^[A-Z0-9-]{3,24}$'),
 percent_off integer not null check(percent_off between 1 and 90),
 product_id text references public.ct_products(id),
 active boolean not null default false,
 starts_at timestamptz not null default clock_timestamp(),
 ends_at timestamptz not null,
 max_uses integer not null check(max_uses between 1 and 100000),
 check(ends_at>starts_at)
);
alter table public.ct_orders add column coupon_code text references public.ct_coupons(code);
alter table public.ct_orders add column discount_unit_cents integer not null default 0 check(discount_unit_cents>=0 and discount_unit_cents<unit_price_cents);
alter table public.ct_orders add constraint ct_coupon_shape check((coupon_code is null and discount_unit_cents=0) or (coupon_code is not null and discount_unit_cents>0));
create index ct_coupon_usage_idx on public.ct_orders(coupon_code) where coupon_code is not null;
create table public.ct_campaign_sessions(
 id uuid primary key,
 source text not null check(source in ('tiktok','instagram','direct','other')),
 campaign text not null check(campaign in ('bio','carregadores','catalogo','none')),
 visited_at timestamptz not null default clock_timestamp(),
 cart_at timestamptz
);
create table public.ct_campaign_orders(
 order_id uuid primary key references public.ct_orders(id),
 session_id uuid not null references public.ct_campaign_sessions(id) on delete cascade
);
create index ct_campaign_orders_session_idx on public.ct_campaign_orders(session_id);
alter table public.ct_coupons enable row level security;
alter table public.ct_campaign_sessions enable row level security;
alter table public.ct_campaign_orders enable row level security;
revoke all on public.ct_coupons,public.ct_campaign_sessions,public.ct_campaign_orders from public,anon,authenticated,service_role;
grant select,insert,update on public.ct_coupons to service_role;
grant select,insert,update,delete on public.ct_campaign_sessions to service_role;
grant select,insert,delete on public.ct_campaign_orders to service_role;

create function public.ct_coupon_quote(p_code text,p_product_id text,p_price integer) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare c public.ct_coupons%rowtype; discount integer;
begin
 if p_code is null or p_price is null or p_price<1 or p_price>100000000 then return null; end if;
 select * into c from public.ct_coupons where code=p_code;
 if not found or not c.active or statement_timestamp()<c.starts_at or statement_timestamp()>=c.ends_at or (c.product_id is not null and c.product_id is distinct from p_product_id) then return null; end if;
 if not exists(select 1 from public.ct_products where id=p_product_id and active and demo_only and price_cents=p_price) then return null; end if;
 if (select count(*) from public.ct_orders where coupon_code=c.code)>=c.max_uses then return null; end if;
 discount:=(p_price::bigint*c.percent_off/100)::integer;
 if discount<1 or discount>=p_price then return null; end if;
 return jsonb_build_object('code',c.code,'percentOff',c.percent_off,'discountUnitCents',discount);
end $$;

create function public.ct_marketing_reserve(p_request_id uuid,p_product_id text,p_quantity integer,p_price_cents integer,p_fulfillment text,p_shipping_cents integer,p_zone text,p_coupon text,p_discount integer,p_session uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare ord public.ct_orders%rowtype; result jsonb; q jsonb; oid uuid;
begin
 if p_request_id is null or p_discount is null or p_discount<0 or (p_coupon is null and p_discount<>0) or (p_coupon is not null and p_coupon !~ '^[A-Z0-9-]{3,24}$') then return jsonb_build_object('code','invalid'); end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_request_id::text,0));
 select * into ord from public.ct_orders where request_id=p_request_id;
 if found then
  if ord.coupon_code is distinct from p_coupon or ord.discount_unit_cents<>p_discount then return jsonb_build_object('code','conflict'); end if;
  return public.ct_reserve_delivery(p_request_id,p_product_id,p_quantity,p_price_cents,p_fulfillment,p_shipping_cents,p_zone);
 end if;
 if p_coupon is not null then
  perform 1 from public.ct_coupons where code=p_coupon for update;
  q:=public.ct_coupon_quote(p_coupon,p_product_id,p_price_cents);
  if q is null or (q->>'discountUnitCents')::integer<>p_discount then return jsonb_build_object('code','coupon_changed'); end if;
 end if;
 result:=public.ct_reserve_delivery(p_request_id,p_product_id,p_quantity,p_price_cents,p_fulfillment,p_shipping_cents,p_zone);
 if result->>'code'<>'created' then return result; end if;
 oid:=(result->'order'->>'id')::uuid;
 update public.ct_orders set coupon_code=p_coupon,discount_unit_cents=p_discount where id=oid returning * into ord;
 if p_session is not null then
  insert into public.ct_campaign_orders(order_id,session_id)
  select oid,id from public.ct_campaign_sessions where id=p_session and visited_at>clock_timestamp()-interval '30 days' for key share;
 end if;
 return jsonb_build_object('code','created','order',to_jsonb(ord));
end $$;

create function public.ct_campaign_event(p_session uuid,p_source text,p_campaign text,p_event text) returns boolean
language plpgsql security invoker set search_path='' as $$
begin
 if p_session is null or p_source is null or p_source not in ('tiktok','instagram','direct','other') or p_campaign is null or p_campaign not in ('bio','carregadores','catalogo','none') or p_event is null or p_event not in ('visit','cart','forget') then return false; end if;
 if p_event='forget' then delete from public.ct_campaign_sessions where id=p_session; return true; end if;
 if p_event='visit' then insert into public.ct_campaign_sessions(id,source,campaign) values(p_session,p_source,p_campaign) on conflict(id) do nothing;
 else update public.ct_campaign_sessions set cart_at=coalesce(cart_at,clock_timestamp()) where id=p_session; end if;
 return true;
end $$;
create function public.ct_marketing_report() returns jsonb language sql stable security invoker set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(x) order by x.source,x.campaign),'[]'::jsonb) from (
 select s.source,s.campaign,count(*) visits,count(*) filter(where s.cart_at is not null) carts,
 count(*) filter(where exists(select 1 from public.ct_campaign_orders a where a.session_id=s.id)) checkouts,
 count(*) filter(where exists(select 1 from public.ct_campaign_orders a join public.ct_orders o on o.id=a.order_id where a.session_id=s.id and o.status='paid' and o.test_mode)) paid
 from public.ct_campaign_sessions s where s.visited_at>statement_timestamp()-interval '30 days' group by s.source,s.campaign
 ) x
$$;
create function public.ct_admin_coupons() returns jsonb language sql stable security invoker set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(x) order by x.code),'[]'::jsonb) from (
 select c.*, (select count(*) from public.ct_orders where coupon_code=c.code) uses from public.ct_coupons c order by code limit 100
 ) x
$$;
alter table public.ct_admin_audit drop constraint ct_admin_audit_action_check;
alter table public.ct_admin_audit add constraint ct_admin_audit_action_check check(action in ('product_created','product_updated','order_note','coupon_created','coupon_paused'));
create function public.ct_admin_coupon(p_actor uuid,p_code text,p_percent integer,p_product text,p_days integer,p_max integer,p_active boolean,p_pause boolean)
returns text language plpgsql security invoker set search_path='' as $$
begin
 if p_actor is null or p_code is null or p_code !~ '^[A-Z0-9-]{3,24}
 if p_percent is null or p_percent not between 1 and 90 or p_days is null or p_days not between 1 and 90 or p_max is null or p_max not between 1 and 100000 or p_active is null then return 'invalid'; end if;
 if p_product is not null and not exists(select 1 from public.ct_products where id=p_product and demo_only) then return 'missing'; end if;
 insert into public.ct_coupons(code,percent_off,product_id,active,ends_at,max_uses) values(p_code,p_percent,p_product,p_active,clock_timestamp()+p_days*interval '1 day',p_max) on conflict(code) do nothing;
 if not found then return 'conflict'; end if;
 insert into public.ct_admin_audit(actor_id,action,entity_id,details) values(p_actor,'coupon_created',p_code,jsonb_build_object('percent_off',p_percent,'product_id',p_product,'days',p_days,'max_uses',p_max,'active',p_active));
 return 'ok';
end $;

create or replace function public.ct_reconcile_payment(
  p_payment_id text, p_order_id uuid, p_preference_id text, p_collector_id text,
  p_status text, p_amount_cents bigint, p_refunded_cents bigint, p_currency text,
  p_updated_at timestamptz, p_live_mode boolean
) returns text language plpgsql security invoker set search_path = '' as $$
declare
  ord public.ct_orders%rowtype;
  prod public.ct_products%rowtype;
  prev public.ct_payments%rowtype;
  sku text;
  outcome text;
  held bigint;
  now_at timestamptz;
begin
  if p_live_mode is distinct from false or p_payment_id is null or p_payment_id !~ '^[0-9]{1,32}$'
    or p_order_id is null or p_preference_id is null or length(p_preference_id) not between 1 and 200
    or p_collector_id is null or p_collector_id !~ '^[0-9]{1,32}$'
    or p_status is null or p_status not in ('approved','pending','in_process','authorized','rejected','cancelled','refunded','charged_back','in_mediation')
    or p_amount_cents is null or p_amount_cents <= 0 or p_refunded_cents is null or p_refunded_cents < 0 or p_refunded_cents > p_amount_cents
    or p_currency is null or p_updated_at is null or not isfinite(p_updated_at) then
    return 'invalid';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('ct-payment:' || p_payment_id,0));
  select * into prev from public.ct_payments where id=p_payment_id;
  if found and (prev.order_id <> p_order_id or prev.preference_id <> p_preference_id or prev.collector_id <> p_collector_id) then return 'conflict'; end if;
  select product_id into sku from public.ct_orders where id=p_order_id;
  if not found then return 'unknown_order'; end if;
  select * into prod from public.ct_products where id=sku for update;
  select * into ord from public.ct_orders where id=p_order_id for update;
  if not found or not ord.test_mode or not prod.demo_only then return 'invalid'; end if;
  -- Missing attachment can be a race with checkout; do not acknowledge it.
  if ord.preference_id is null then return 'not_attached'; end if;
  if ord.preference_id <> p_preference_id then return 'conflict'; end if;
  if prev.id is not null then
    if p_updated_at < prev.provider_updated_at then return 'stale'; end if;
    if p_updated_at = prev.provider_updated_at then
      if prev.status = p_status and prev.amount_cents = p_amount_cents and prev.refunded_cents = p_refunded_cents and prev.currency=p_currency then return 'duplicate'; end if;
      update public.ct_orders set status='review' where id=ord.id;
      return 'review';
    end if;
    -- An apparent reversal of a refund/chargeback needs manual review, not fulfillment.
    if (prev.status in ('refunded','charged_back','in_mediation') or prev.refunded_cents>0)
      and p_status='approved' and p_refunded_cents=0 then
      update public.ct_orders set status='review' where id=ord.id;
      return 'review';
    end if;
  end if;
  now_at := clock_timestamp();
  if p_currency <> ord.currency or p_amount_cents <> ord.total_cents - ord.discount_unit_cents::bigint*ord.quantity + ord.shipping_cents then
    update public.ct_orders set status='review' where id=ord.id;
    outcome := 'review_amount';
  elsif p_status in ('charged_back','in_mediation') then
    update public.ct_orders set status='disputed' where id=ord.id and (primary_payment_id is null or primary_payment_id=p_payment_id);
    if ord.primary_payment_id is not null and ord.primary_payment_id<>p_payment_id then update public.ct_orders set status='review' where id=ord.id; end if;
    outcome := 'dispute';
  elsif p_status='refunded' or p_refunded_cents>0 then
    -- Never replenish stock automatically: merchandise return must be verified.
    update public.ct_orders set status=case when (primary_payment_id is null or primary_payment_id=p_payment_id)
      and (p_status='refunded' or p_refunded_cents=p_amount_cents) then 'refunded' else 'review' end where id=ord.id;
    outcome := 'refund';
  elsif p_status='approved' then
    if ord.primary_payment_id is not null then
      if ord.primary_payment_id<>p_payment_id then
        update public.ct_orders set status='review' where id=ord.id;
        outcome := 'review_duplicate_payment';
      else
        outcome := 'already_debited';
      end if;
    elsif ord.status not in ('reserved','checkout_ready') or ord.expires_at <= now_at or not prod.active then
      update public.ct_orders set status='review' where id=ord.id;
      outcome := 'review_late';
    else
      select coalesce(sum(quantity),0) into held from public.ct_orders where product_id=sku and id<>ord.id
        and status in ('reserved','checkout_ready') and expires_at>now_at;
      if prod.stock-held<ord.quantity then
        update public.ct_orders set status='review' where id=ord.id;
        outcome := 'review_stock';
      else
        update public.ct_products set stock=stock-ord.quantity where id=sku;
        update public.ct_orders set status='paid',primary_payment_id=p_payment_id,stock_debited=true where id=ord.id;
        outcome := 'paid';
      end if;
    end if;
  else
    -- A failed/pending attempt does not cancel other attempts or restore paid stock.
    if ord.primary_payment_id=p_payment_id then
      update public.ct_orders set status='review' where id=ord.id;
      outcome := 'review_transition';
    else
      outcome := 'recorded';
    end if;
  end if;
  insert into public.ct_payments(id,order_id,preference_id,collector_id,status,amount_cents,refunded_cents,currency,provider_updated_at,outcome)
  values(p_payment_id,p_order_id,p_preference_id,p_collector_id,p_status,p_amount_cents,p_refunded_cents,p_currency,p_updated_at,outcome)
  on conflict(id) do update set status=excluded.status,amount_cents=excluded.amount_cents,refunded_cents=excluded.refunded_cents,
    currency=excluded.currency,provider_updated_at=excluded.provider_updated_at,outcome=excluded.outcome,recorded_at=clock_timestamp();
  -- Do not present a clean paid/refunded status if another payment is still financially exposed.
  if exists (select 1 from public.ct_payments cp where cp.order_id=ord.id
      and cp.id is distinct from coalesce(ord.primary_payment_id,p_payment_id)
      and (cp.status in ('approved','in_mediation','charged_back') or cp.refunded_cents>0)
      and cp.refunded_cents<cp.amount_cents and cp.status<>'refunded') then
    update public.ct_orders set status='review' where id=ord.id;
  end if;
  return outcome;
end $$;

create or replace function public.ct_order_status(p_order_id uuid,p_request_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('id',id,'product_id',product_id,'title',title,'quantity',quantity,'total_cents',total_cents,
 'discount_cents',discount_unit_cents::bigint*quantity,'shipping_cents',shipping_cents,'payable_cents',total_cents-discount_unit_cents::bigint*quantity+shipping_cents,'fulfillment',fulfillment,'currency',currency,
 'status',case when status in ('reserved','checkout_ready') and expires_at<=statement_timestamp() then 'expired' else status end,
 'expires_at',expires_at,'test_mode',test_mode)
 from public.ct_orders where id=p_order_id and request_id=p_request_id
$$;

create or replace function public.ct_admin_snapshot(p_section text,p_offset integer,p_search text,p_status text)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare rows_json jsonb; summary jsonb; total bigint; search_text text:=coalesce(p_search,'');
begin
 if p_offset is null or p_offset not between 0 and 100000 or length(search_text)>100 or p_section is null or p_section not in ('products','orders','payments','audit') then raise exception 'invalid query'; end if;
 select jsonb_build_object(
  'products',(select count(*) from public.ct_products where demo_only),
  'stock',(select coalesce(sum(stock),0) from public.ct_products where demo_only),
  'orders',(select count(*) from public.ct_orders where test_mode),
  'paid_orders',(select count(*) from public.ct_orders where test_mode and status='paid'),
  'review_orders',(select count(*) from public.ct_orders where test_mode and status in ('review','disputed')),
  'reserved_units',(select coalesce(sum(quantity),0) from public.ct_orders where test_mode and status in ('reserved','checkout_ready') and expires_at>statement_timestamp()),
  'paid_cents',(select coalesce(sum(total_cents-discount_unit_cents::bigint*quantity),0) from public.ct_orders where test_mode and status='paid'),
  'shipping_cents',(select coalesce(sum(shipping_cents),0) from public.ct_orders where test_mode and status='paid'),
  'refund_cents',(select coalesce(sum(refunded_cents),0) from public.ct_payments),
  'margin_cents',(select coalesce(sum(total_cents-quantity::bigint*(unit_cost_cents+discount_unit_cents)),0) from public.ct_orders where test_mode and status='paid' and unit_cost_cents is not null),
  'missing_cost',(select count(*) from public.ct_orders where test_mode and status='paid' and unit_cost_cents is null)
 ) into summary;
 if p_section='products' then
  select count(*) into total from public.ct_products where demo_only and (strpos(lower(id),lower(search_text))>0 or strpos(lower(title),lower(search_text))>0);
  select coalesce(jsonb_agg(to_jsonb(x) order by x.id),'[]'::jsonb) into rows_json from (
   select p.*,coalesce(r.held,0) reserved,greatest(0,p.stock-coalesce(r.held,0)) available
   from public.ct_products p left join lateral (select sum(quantity) held from public.ct_orders where product_id=p.id and status in ('reserved','checkout_ready') and expires_at>statement_timestamp()) r on true
   where p.demo_only and (strpos(lower(p.id),lower(search_text))>0 or strpos(lower(p.title),lower(search_text))>0) order by p.id limit 25 offset p_offset
  ) x;
 elsif p_section='orders' then
  select count(*) into total from public.ct_orders where test_mode and (strpos(lower(id::text),lower(search_text))>0 or strpos(lower(title),lower(search_text))>0)
   and (coalesce(p_status,'')='' or (case when status in ('reserved','checkout_ready') and expires_at<=statement_timestamp() then 'expired' else status end)=p_status);
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id),'[]'::jsonb) into rows_json from (
   select id,product_id,title,quantity,total_cents,shipping_cents,fulfillment,discount_unit_cents::bigint*quantity discount_cents,total_cents-discount_unit_cents::bigint*quantity+shipping_cents payable_cents,unit_cost_cents,created_at,expires_at,primary_payment_id,stock_debited,
    case when status in ('reserved','checkout_ready') and expires_at<=statement_timestamp() then 'expired' else status end status
   from public.ct_orders where test_mode and (strpos(lower(id::text),lower(search_text))>0 or strpos(lower(title),lower(search_text))>0)
   and (coalesce(p_status,'')='' or (case when status in ('reserved','checkout_ready') and expires_at<=statement_timestamp() then 'expired' else status end)=p_status)
   order by created_at desc,id limit 25 offset p_offset
  ) x;
 elsif p_section='payments' then
  select count(*) into total from public.ct_payments where (strpos(id,search_text)>0 or strpos(order_id::text,search_text)>0) and (coalesce(p_status,'')='' or status=p_status);
  select coalesce(jsonb_agg(to_jsonb(x) order by x.provider_updated_at desc,x.id),'[]'::jsonb) into rows_json from (
   select id,order_id,status,amount_cents,refunded_cents,currency,outcome,provider_updated_at from public.ct_payments
   where (strpos(id,search_text)>0 or strpos(order_id::text,search_text)>0) and (coalesce(p_status,'')='' or status=p_status)
   order by provider_updated_at desc,id limit 25 offset p_offset
  ) x;
 else
  select count(*) into total from public.ct_admin_audit where strpos(entity_id,search_text)>0;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id),'[]'::jsonb) into rows_json from (
   select * from public.ct_admin_audit where strpos(entity_id,search_text)>0 order by created_at desc,id limit 25 offset p_offset
  ) x;
 end if;
 return jsonb_build_object('summary',summary,'rows',rows_json,'total',total);
end $$;

revoke all on function public.ct_coupon_quote(text,text,integer),public.ct_marketing_reserve(uuid,text,integer,integer,text,integer,text,text,integer,uuid),public.ct_campaign_event(uuid,text,text,text),public.ct_marketing_report(),public.ct_admin_coupons(),public.ct_admin_coupon(uuid,text,integer,text,integer,integer,boolean,boolean) from public,anon,authenticated,service_role;
grant execute on function public.ct_coupon_quote(text,text,integer),public.ct_marketing_reserve(uuid,text,integer,integer,text,integer,text,text,integer,uuid),public.ct_campaign_event(uuid,text,text,text),public.ct_marketing_report(),public.ct_admin_coupons(),public.ct_admin_coupon(uuid,text,integer,text,integer,integer,boolean,boolean) to service_role;
commit;
 then return 'invalid'; end if;
 if p_pause is true then
  update public.ct_coupons set active=false where code=p_code and active;
  if not found then return 'missing'; end if;
  insert into public.ct_admin_audit(actor_id,action,entity_id,details) values(p_actor,'coupon_paused',p_code,jsonb_build_object('active',false));
  return 'ok';
 end if;
 if p_percent is null or p_percent not between 1 and 90 or p_days is null or p_days not between 1 and 90 or p_max is null or p_max not between 1 and 100000 or p_active is null then return 'invalid'; end if;
 if p_product is not null and not exists(select 1 from public.ct_products where id=p_product and demo_only) then return 'missing'; end if;
 insert into public.ct_coupons(code,percent_off,product_id,active,ends_at,max_uses) values(p_code,p_percent,p_product,p_active,clock_timestamp()+p_days*interval '1 day',p_max) on conflict(code) do nothing;
 return case when found then 'ok' else 'conflict' end;
end $$;

create or replace function public.ct_reconcile_payment(
  p_payment_id text, p_order_id uuid, p_preference_id text, p_collector_id text,
  p_status text, p_amount_cents bigint, p_refunded_cents bigint, p_currency text,
  p_updated_at timestamptz, p_live_mode boolean
) returns text language plpgsql security invoker set search_path = '' as $$
declare
  ord public.ct_orders%rowtype;
  prod public.ct_products%rowtype;
  prev public.ct_payments%rowtype;
  sku text;
  outcome text;
  held bigint;
  now_at timestamptz;
begin
  if p_live_mode is distinct from false or p_payment_id is null or p_payment_id !~ '^[0-9]{1,32}$'
    or p_order_id is null or p_preference_id is null or length(p_preference_id) not between 1 and 200
    or p_collector_id is null or p_collector_id !~ '^[0-9]{1,32}$'
    or p_status is null or p_status not in ('approved','pending','in_process','authorized','rejected','cancelled','refunded','charged_back','in_mediation')
    or p_amount_cents is null or p_amount_cents <= 0 or p_refunded_cents is null or p_refunded_cents < 0 or p_refunded_cents > p_amount_cents
    or p_currency is null or p_updated_at is null or not isfinite(p_updated_at) then
    return 'invalid';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('ct-payment:' || p_payment_id,0));
  select * into prev from public.ct_payments where id=p_payment_id;
  if found and (prev.order_id <> p_order_id or prev.preference_id <> p_preference_id or prev.collector_id <> p_collector_id) then return 'conflict'; end if;
  select product_id into sku from public.ct_orders where id=p_order_id;
  if not found then return 'unknown_order'; end if;
  select * into prod from public.ct_products where id=sku for update;
  select * into ord from public.ct_orders where id=p_order_id for update;
  if not found or not ord.test_mode or not prod.demo_only then return 'invalid'; end if;
  -- Missing attachment can be a race with checkout; do not acknowledge it.
  if ord.preference_id is null then return 'not_attached'; end if;
  if ord.preference_id <> p_preference_id then return 'conflict'; end if;
  if prev.id is not null then
    if p_updated_at < prev.provider_updated_at then return 'stale'; end if;
    if p_updated_at = prev.provider_updated_at then
      if prev.status = p_status and prev.amount_cents = p_amount_cents and prev.refunded_cents = p_refunded_cents and prev.currency=p_currency then return 'duplicate'; end if;
      update public.ct_orders set status='review' where id=ord.id;
      return 'review';
    end if;
    -- An apparent reversal of a refund/chargeback needs manual review, not fulfillment.
    if (prev.status in ('refunded','charged_back','in_mediation') or prev.refunded_cents>0)
      and p_status='approved' and p_refunded_cents=0 then
      update public.ct_orders set status='review' where id=ord.id;
      return 'review';
    end if;
  end if;
  now_at := clock_timestamp();
  if p_currency <> ord.currency or p_amount_cents <> ord.total_cents - ord.discount_unit_cents::bigint*ord.quantity + ord.shipping_cents then
    update public.ct_orders set status='review' where id=ord.id;
    outcome := 'review_amount';
  elsif p_status in ('charged_back','in_mediation') then
    update public.ct_orders set status='disputed' where id=ord.id and (primary_payment_id is null or primary_payment_id=p_payment_id);
    if ord.primary_payment_id is not null and ord.primary_payment_id<>p_payment_id then update public.ct_orders set status='review' where id=ord.id; end if;
    outcome := 'dispute';
  elsif p_status='refunded' or p_refunded_cents>0 then
    -- Never replenish stock automatically: merchandise return must be verified.
    update public.ct_orders set status=case when (primary_payment_id is null or primary_payment_id=p_payment_id)
      and (p_status='refunded' or p_refunded_cents=p_amount_cents) then 'refunded' else 'review' end where id=ord.id;
    outcome := 'refund';
  elsif p_status='approved' then
    if ord.primary_payment_id is not null then
      if ord.primary_payment_id<>p_payment_id then
        update public.ct_orders set status='review' where id=ord.id;
        outcome := 'review_duplicate_payment';
      else
        outcome := 'already_debited';
      end if;
    elsif ord.status not in ('reserved','checkout_ready') or ord.expires_at <= now_at or not prod.active then
      update public.ct_orders set status='review' where id=ord.id;
      outcome := 'review_late';
    else
      select coalesce(sum(quantity),0) into held from public.ct_orders where product_id=sku and id<>ord.id
        and status in ('reserved','checkout_ready') and expires_at>now_at;
      if prod.stock-held<ord.quantity then
        update public.ct_orders set status='review' where id=ord.id;
        outcome := 'review_stock';
      else
        update public.ct_products set stock=stock-ord.quantity where id=sku;
        update public.ct_orders set status='paid',primary_payment_id=p_payment_id,stock_debited=true where id=ord.id;
        outcome := 'paid';
      end if;
    end if;
  else
    -- A failed/pending attempt does not cancel other attempts or restore paid stock.
    if ord.primary_payment_id=p_payment_id then
      update public.ct_orders set status='review' where id=ord.id;
      outcome := 'review_transition';
    else
      outcome := 'recorded';
    end if;
  end if;
  insert into public.ct_payments(id,order_id,preference_id,collector_id,status,amount_cents,refunded_cents,currency,provider_updated_at,outcome)
  values(p_payment_id,p_order_id,p_preference_id,p_collector_id,p_status,p_amount_cents,p_refunded_cents,p_currency,p_updated_at,outcome)
  on conflict(id) do update set status=excluded.status,amount_cents=excluded.amount_cents,refunded_cents=excluded.refunded_cents,
    currency=excluded.currency,provider_updated_at=excluded.provider_updated_at,outcome=excluded.outcome,recorded_at=clock_timestamp();
  -- Do not present a clean paid/refunded status if another payment is still financially exposed.
  if exists (select 1 from public.ct_payments cp where cp.order_id=ord.id
      and cp.id is distinct from coalesce(ord.primary_payment_id,p_payment_id)
      and (cp.status in ('approved','in_mediation','charged_back') or cp.refunded_cents>0)
      and cp.refunded_cents<cp.amount_cents and cp.status<>'refunded') then
    update public.ct_orders set status='review' where id=ord.id;
  end if;
  return outcome;
end $$;

create or replace function public.ct_order_status(p_order_id uuid,p_request_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('id',id,'product_id',product_id,'title',title,'quantity',quantity,'total_cents',total_cents,
 'discount_cents',discount_unit_cents::bigint*quantity,'shipping_cents',shipping_cents,'payable_cents',total_cents-discount_unit_cents::bigint*quantity+shipping_cents,'fulfillment',fulfillment,'currency',currency,
 'status',case when status in ('reserved','checkout_ready') and expires_at<=statement_timestamp() then 'expired' else status end,
 'expires_at',expires_at,'test_mode',test_mode)
 from public.ct_orders where id=p_order_id and request_id=p_request_id
$$;

create or replace function public.ct_admin_snapshot(p_section text,p_offset integer,p_search text,p_status text)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare rows_json jsonb; summary jsonb; total bigint; search_text text:=coalesce(p_search,'');
begin
 if p_offset is null or p_offset not between 0 and 100000 or length(search_text)>100 or p_section is null or p_section not in ('products','orders','payments','audit') then raise exception 'invalid query'; end if;
 select jsonb_build_object(
  'products',(select count(*) from public.ct_products where demo_only),
  'stock',(select coalesce(sum(stock),0) from public.ct_products where demo_only),
  'orders',(select count(*) from public.ct_orders where test_mode),
  'paid_orders',(select count(*) from public.ct_orders where test_mode and status='paid'),
  'review_orders',(select count(*) from public.ct_orders where test_mode and status in ('review','disputed')),
  'reserved_units',(select coalesce(sum(quantity),0) from public.ct_orders where test_mode and status in ('reserved','checkout_ready') and expires_at>statement_timestamp()),
  'paid_cents',(select coalesce(sum(total_cents-discount_unit_cents::bigint*quantity),0) from public.ct_orders where test_mode and status='paid'),
  'shipping_cents',(select coalesce(sum(shipping_cents),0) from public.ct_orders where test_mode and status='paid'),
  'refund_cents',(select coalesce(sum(refunded_cents),0) from public.ct_payments),
  'margin_cents',(select coalesce(sum(total_cents-quantity::bigint*(unit_cost_cents+discount_unit_cents)),0) from public.ct_orders where test_mode and status='paid' and unit_cost_cents is not null),
  'missing_cost',(select count(*) from public.ct_orders where test_mode and status='paid' and unit_cost_cents is null)
 ) into summary;
 if p_section='products' then
  select count(*) into total from public.ct_products where demo_only and (strpos(lower(id),lower(search_text))>0 or strpos(lower(title),lower(search_text))>0);
  select coalesce(jsonb_agg(to_jsonb(x) order by x.id),'[]'::jsonb) into rows_json from (
   select p.*,coalesce(r.held,0) reserved,greatest(0,p.stock-coalesce(r.held,0)) available
   from public.ct_products p left join lateral (select sum(quantity) held from public.ct_orders where product_id=p.id and status in ('reserved','checkout_ready') and expires_at>statement_timestamp()) r on true
   where p.demo_only and (strpos(lower(p.id),lower(search_text))>0 or strpos(lower(p.title),lower(search_text))>0) order by p.id limit 25 offset p_offset
  ) x;
 elsif p_section='orders' then
  select count(*) into total from public.ct_orders where test_mode and (strpos(lower(id::text),lower(search_text))>0 or strpos(lower(title),lower(search_text))>0)
   and (coalesce(p_status,'')='' or (case when status in ('reserved','checkout_ready') and expires_at<=statement_timestamp() then 'expired' else status end)=p_status);
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id),'[]'::jsonb) into rows_json from (
   select id,product_id,title,quantity,total_cents,shipping_cents,fulfillment,discount_unit_cents::bigint*quantity discount_cents,total_cents-discount_unit_cents::bigint*quantity+shipping_cents payable_cents,unit_cost_cents,created_at,expires_at,primary_payment_id,stock_debited,
    case when status in ('reserved','checkout_ready') and expires_at<=statement_timestamp() then 'expired' else status end status
   from public.ct_orders where test_mode and (strpos(lower(id::text),lower(search_text))>0 or strpos(lower(title),lower(search_text))>0)
   and (coalesce(p_status,'')='' or (case when status in ('reserved','checkout_ready') and expires_at<=statement_timestamp() then 'expired' else status end)=p_status)
   order by created_at desc,id limit 25 offset p_offset
  ) x;
 elsif p_section='payments' then
  select count(*) into total from public.ct_payments where (strpos(id,search_text)>0 or strpos(order_id::text,search_text)>0) and (coalesce(p_status,'')='' or status=p_status);
  select coalesce(jsonb_agg(to_jsonb(x) order by x.provider_updated_at desc,x.id),'[]'::jsonb) into rows_json from (
   select id,order_id,status,amount_cents,refunded_cents,currency,outcome,provider_updated_at from public.ct_payments
   where (strpos(id,search_text)>0 or strpos(order_id::text,search_text)>0) and (coalesce(p_status,'')='' or status=p_status)
   order by provider_updated_at desc,id limit 25 offset p_offset
  ) x;
 else
  select count(*) into total from public.ct_admin_audit where strpos(entity_id,search_text)>0;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id),'[]'::jsonb) into rows_json from (
   select * from public.ct_admin_audit where strpos(entity_id,search_text)>0 order by created_at desc,id limit 25 offset p_offset
  ) x;
 end if;
 return jsonb_build_object('summary',summary,'rows',rows_json,'total',total);
end $$;

revoke all on function public.ct_coupon_quote(text,text,integer),public.ct_marketing_reserve(uuid,text,integer,integer,text,integer,text,text,integer,uuid),public.ct_campaign_event(uuid,text,text,text),public.ct_marketing_report(),public.ct_admin_coupons(),public.ct_admin_coupon(uuid,text,integer,text,integer,integer,boolean,boolean) from public,anon,authenticated,service_role;
grant execute on function public.ct_coupon_quote(text,text,integer),public.ct_marketing_reserve(uuid,text,integer,integer,text,integer,text,text,integer,uuid),public.ct_campaign_event(uuid,text,text,text),public.ct_marketing_report(),public.ct_admin_coupons(),public.ct_admin_coupon(uuid,text,integer,text,integer,integer,boolean,boolean) to service_role;
commit;
