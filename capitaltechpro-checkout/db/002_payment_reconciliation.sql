-- Apply once after 001, only in an isolated test database.
begin;
alter table public.ct_orders drop constraint ct_orders_status_check;
alter table public.ct_orders add constraint ct_orders_status_check
  check (status in ('reserved','checkout_ready','expired','paid','review','refunded','disputed'));
alter table public.ct_orders add column primary_payment_id text unique;
alter table public.ct_orders add column stock_debited boolean not null default false;
alter table public.ct_orders add constraint ct_paid_requires_debit check (status <> 'paid' or (stock_debited and primary_payment_id is not null));
alter table public.ct_orders add constraint ct_debit_requires_payment check (not stock_debited or primary_payment_id is not null);
create table public.ct_payments (
  id text primary key check (id ~ '^[0-9]{1,32}$'),
  order_id uuid not null references public.ct_orders(id),
  preference_id text not null,
  collector_id text not null,
  status text not null,
  amount_cents bigint not null check (amount_cents > 0),
  refunded_cents bigint not null check (refunded_cents >= 0 and refunded_cents <= amount_cents),
  currency text not null,
  provider_updated_at timestamptz not null,
  outcome text not null,
  recorded_at timestamptz not null default clock_timestamp()
);
create index ct_payments_order_idx on public.ct_payments(order_id);
alter table public.ct_payments enable row level security;
revoke all on public.ct_payments from public, anon, authenticated, service_role;
grant select, insert, update on public.ct_payments to service_role;

-- Called only after the server reads authenticated provider records.
-- Lock order: payment ID, SKU, order. Matches the SKU -> order ordering of reservations.
create function public.ct_reconcile_payment(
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
  if p_currency <> ord.currency or p_amount_cents <> ord.total_cents then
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
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('id',id,'product_id',product_id,'quantity',quantity,'total_cents',total_cents,'currency',currency,
    'status',case when status in ('reserved','checkout_ready') and expires_at<=statement_timestamp() then 'expired' else status end,
    'expires_at',expires_at,'test_mode',test_mode)
  from public.ct_orders where id=p_order_id and request_id=p_request_id
$$;
revoke all on function public.ct_reconcile_payment(text,uuid,text,text,text,bigint,bigint,text,timestamptz,boolean) from public,anon,authenticated,service_role;
grant execute on function public.ct_reconcile_payment(text,uuid,text,text,text,bigint,bigint,text,timestamptz,boolean) to service_role;
commit;
