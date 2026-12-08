-- Apply once to a dedicated Capital Tech test project, never Euler.
begin;
create table public.ct_products (
  id text primary key check (id ~ '^[a-z0-9-]{1,80}$'),
  title text not null check (length(title) between 1 and 200),
  price_cents integer not null check (price_cents between 1 and 100000000),
  stock integer not null check (stock >= 0),
  active boolean not null default false,
  demo_only boolean not null default true
);
create table public.ct_orders (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique,
  product_id text not null references public.ct_products(id),
  title text not null,
  quantity integer not null check (quantity between 1 and 20),
  unit_price_cents integer not null check (unit_price_cents between 1 and 100000000),
  total_cents bigint generated always as (quantity::bigint * unit_price_cents) stored,
  currency text not null default 'BRL' check (currency = 'BRL'),
  test_mode boolean not null default true check (test_mode),
  status text not null default 'reserved' check (status in ('reserved','checkout_ready','expired')),
  created_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null,
  preference_id text unique,
  checkout_url text,
  check (expires_at > created_at),
  check ((preference_id is null) = (checkout_url is null)),
  check (status <> 'checkout_ready' or preference_id is not null)
);
create index ct_orders_active_idx on public.ct_orders(product_id, expires_at) where status in ('reserved','checkout_ready');
alter table public.ct_products enable row level security;
alter table public.ct_orders enable row level security;
revoke all on public.ct_products, public.ct_orders from public, anon, authenticated, service_role;
grant select on public.ct_products to service_role;
-- Row locking requires UPDATE privilege. No public role receives it.
grant update on public.ct_products to service_role;
grant select, insert, update on public.ct_orders to service_role;

create function public.ct_reserve(p_request_id uuid, p_product_id text, p_quantity integer)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  prod public.ct_products%rowtype;
  ord public.ct_orders%rowtype;
  held bigint;
  now_at timestamptz;
begin
  if p_request_id is null or p_product_id is null or p_quantity is null or p_quantity not between 1 and 20 then
    return jsonb_build_object('code','invalid');
  end if;
  -- Same idempotency key serialized even when the requested SKU differs.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_request_id::text, 0));
  select * into ord from public.ct_orders where request_id = p_request_id;
  if found then
    if ord.product_id <> p_product_id or ord.quantity <> p_quantity then
      return jsonb_build_object('code','conflict');
    end if;
    if ord.expires_at <= clock_timestamp() or ord.status = 'expired' then
      return jsonb_build_object('code','expired');
    end if;
    return jsonb_build_object('code', 'existing', 'order', to_jsonb(ord));
  end if;
  -- Every new reservation for the same SKU takes this lock before counting stock.
  select * into prod from public.ct_products where id = p_product_id for update;
  if not found or not prod.active or not prod.demo_only then
    return jsonb_build_object('code','unavailable');
  end if;
  now_at := clock_timestamp();
  update public.ct_orders set status = 'expired'
    where product_id = prod.id and status in ('reserved','checkout_ready') and expires_at <= now_at;
  select coalesce(sum(quantity),0) into held from public.ct_orders
    where product_id = prod.id and status in ('reserved','checkout_ready') and expires_at > now_at;
  if prod.stock - held < p_quantity then
    return jsonb_build_object('code','stock');
  end if;
  insert into public.ct_orders(request_id, product_id, title, quantity, unit_price_cents, created_at, expires_at)
    values(p_request_id, prod.id, prod.title, p_quantity, prod.price_cents, now_at, now_at + interval '30 minutes')
    returning * into ord;
  return jsonb_build_object('code','created','order',to_jsonb(ord));
end $$;

create function public.ct_attach_preference(p_order_id uuid, p_preference_id text, p_checkout_url text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  if p_preference_id is null or length(p_preference_id) not between 1 and 200
    or p_checkout_url is null or length(p_checkout_url) > 4096 or p_checkout_url not like 'https://%' then
    return false;
  end if;
  update public.ct_orders set status = 'checkout_ready', preference_id = p_preference_id, checkout_url = p_checkout_url
    where id = p_order_id and status = 'reserved' and expires_at > clock_timestamp();
  return found;
end $$;

create function public.ct_order_status(p_order_id uuid, p_request_id uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('id',id,'product_id',product_id,'quantity',quantity,'total_cents',total_cents,
    'currency',currency,'status',case when expires_at <= statement_timestamp() then 'expired' else status end,
    'expires_at',expires_at,'test_mode',test_mode)
  from public.ct_orders where id = p_order_id and request_id = p_request_id
$$;

create function public.ct_inventory()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'title',p.title,'price_cents',p.price_cents,
    'available',greatest(0,p.stock-coalesce(r.held,0))) order by p.id),'[]'::jsonb)
  from public.ct_products p
  left join lateral (
    select sum(o.quantity) held from public.ct_orders o where o.product_id=p.id
      and o.status in ('reserved','checkout_ready') and o.expires_at > statement_timestamp()
  ) r on true where p.active and p.demo_only
$$;

revoke all on function public.ct_reserve(uuid,text,integer), public.ct_attach_preference(uuid,text,text),
  public.ct_order_status(uuid,uuid), public.ct_inventory() from public, anon, authenticated, service_role;
grant execute on function public.ct_reserve(uuid,text,integer), public.ct_attach_preference(uuid,text,text),
  public.ct_order_status(uuid,uuid), public.ct_inventory() to service_role;

-- Historical data only. Explicit activation is required even for test orders.
insert into public.ct_products(id,title,price_cents,stock,active,demo_only)
  values ('carregador-le-407','Carregador LE-407 — 45W',3999,6,false,true);
commit;
