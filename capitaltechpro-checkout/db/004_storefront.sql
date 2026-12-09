begin;
alter table public.ct_orders add column shipping_cents integer not null default 0 check(shipping_cents between 0 and 1000000);
alter table public.ct_orders add column fulfillment text not null default 'legacy' check(fulfillment in ('legacy','pickup','delivery'));
alter table public.ct_orders add column shipping_zone text;
alter table public.ct_orders add constraint ct_shipping_shape check(
 (fulfillment in ('legacy','pickup') and shipping_cents=0 and shipping_zone is null) or
 (fulfillment='delivery' and shipping_zone is not null and shipping_zone ~ '^[0-9]{1,8}$'));
create function public.ct_reserve_delivery(p_request_id uuid,p_product_id text,p_quantity integer,p_price_cents integer,p_fulfillment text,p_shipping_cents integer,p_zone text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare ord public.ct_orders%rowtype; prod public.ct_products%rowtype; result jsonb; oid uuid;
begin
 if p_request_id is null or p_product_id is null or p_quantity is null or p_quantity not between 1 and 20 or p_price_cents is null or p_price_cents not between 1 and 100000000 or p_shipping_cents is null or p_shipping_cents not between 0 and 1000000 or p_fulfillment is null or p_fulfillment not in ('pickup','delivery')
 or (p_fulfillment='pickup' and (p_shipping_cents<>0 or p_zone is not null))
 or (p_fulfillment='delivery' and (p_zone is null or p_zone !~ '^[0-9]{1,8}$')) then return jsonb_build_object('code','invalid'); end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_request_id::text,0));
 select * into ord from public.ct_orders where request_id=p_request_id;
 if found then
   if ord.product_id<>p_product_id or ord.quantity<>p_quantity or ord.unit_price_cents<>p_price_cents or ord.fulfillment<>p_fulfillment or ord.shipping_cents<>p_shipping_cents or ord.shipping_zone is distinct from p_zone then return jsonb_build_object('code','conflict'); end if;
   if ord.expires_at<=clock_timestamp() or ord.status='expired' then return jsonb_build_object('code','expired'); end if;
   return jsonb_build_object('code','existing','order',to_jsonb(ord));
 end if;
 select * into prod from public.ct_products where id=p_product_id for update;
 if not found or not prod.active or not prod.demo_only then return jsonb_build_object('code','unavailable'); end if;
 if prod.price_cents<>p_price_cents then return jsonb_build_object('code','price_changed'); end if;
 result:=public.ct_reserve(p_request_id,p_product_id,p_quantity);
 if result->>'code'<>'created' then return result; end if;
 oid:=(result->'order'->>'id')::uuid;
 update public.ct_orders set fulfillment=p_fulfillment,shipping_cents=p_shipping_cents,shipping_zone=p_zone where id=oid returning * into ord;
 return jsonb_build_object('code','created','order',to_jsonb(ord));
end $$;
revoke all on function public.ct_reserve_delivery(uuid,text,integer,integer,text,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.ct_reserve_delivery(uuid,text,integer,integer,text,integer,text) to service_role;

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
  if p_currency <> ord.currency or p_amount_cents <> ord.total_cents + ord.shipping_cents then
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
 'shipping_cents',shipping_cents,'payable_cents',total_cents+shipping_cents,'fulfillment',fulfillment,'currency',currency,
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
  'paid_cents',(select coalesce(sum(total_cents),0) from public.ct_orders where test_mode and status='paid'),
  'shipping_cents',(select coalesce(sum(shipping_cents),0) from public.ct_orders where test_mode and status='paid'),
  'refund_cents',(select coalesce(sum(refunded_cents),0) from public.ct_payments),
  'margin_cents',(select coalesce(sum(total_cents-quantity::bigint*unit_cost_cents),0) from public.ct_orders where test_mode and status='paid' and unit_cost_cents is not null),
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
   select id,product_id,title,quantity,total_cents,shipping_cents,fulfillment,total_cents+shipping_cents payable_cents,unit_cost_cents,created_at,expires_at,primary_payment_id,stock_debited,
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
commit;
