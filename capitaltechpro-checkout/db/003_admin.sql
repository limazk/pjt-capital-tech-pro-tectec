-- Apply once after 001 and 002, isolated test database only.
begin;
alter table public.ct_products add column description text not null default '' check(length(description)<=2000);
alter table public.ct_products add column cost_cents integer check(cost_cents between 0 and 100000000);
alter table public.ct_products add column revision bigint not null default 0;
alter table public.ct_orders add column unit_cost_cents integer check(unit_cost_cents between 0 and 100000000);
update public.ct_products set description='Modelo anunciado com USB-A e USB-C. Especificações e homologação precisam ser verificadas.' where id='carregador-le-407';
create function public.ct_product_revision() returns trigger language plpgsql security invoker set search_path='' as $$
begin new.revision:=old.revision+1; return new; end $$;
create trigger ct_product_revision before update on public.ct_products for each row execute function public.ct_product_revision();
create function public.ct_order_cost_snapshot() returns trigger language plpgsql security invoker set search_path='' as $$
begin select cost_cents into new.unit_cost_cents from public.ct_products where id=new.product_id; return new; end $$;
create trigger ct_order_cost_snapshot before insert on public.ct_orders for each row execute function public.ct_order_cost_snapshot();

create table public.ct_admin_audit (
 id uuid primary key default gen_random_uuid(),
 actor_id uuid not null,
 action text not null check(action in ('product_created','product_updated','order_note')),
 entity_id text not null,
 details jsonb not null,
 created_at timestamptz not null default clock_timestamp()
);
create index ct_admin_audit_created_idx on public.ct_admin_audit(created_at desc,id);
alter table public.ct_admin_audit enable row level security;
revoke all on public.ct_admin_audit from public,anon,authenticated,service_role;
grant select,insert on public.ct_admin_audit to service_role;
grant insert on public.ct_products to service_role;

create function public.ct_admin_product(p_actor uuid,p_id text,p_title text,p_description text,p_price integer,p_cost integer,p_stock integer,p_active boolean,p_revision bigint)
returns text language plpgsql security invoker set search_path='' as $$
declare prev public.ct_products%rowtype; saved public.ct_products%rowtype; held bigint;
begin
 if p_actor is null or p_id is null or p_id !~ '^[a-z0-9-]{1,80}$' or p_title is null or length(btrim(p_title)) not between 1 and 200
 or p_description is null or length(p_description)>2000 or p_price is null or p_price not between 1 and 100000000
 or (p_cost is not null and p_cost not between 0 and 100000000) or p_stock is null or p_stock not between 0 and 1000000 or p_active is null
 then return 'invalid'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('ct-admin-product:'||p_id,0));
 select * into prev from public.ct_products where id=p_id for update;
 if not found then
  if p_revision is not null then return 'conflict'; end if;
  insert into public.ct_products(id,title,description,price_cents,cost_cents,stock,active,demo_only)
  values(p_id,btrim(p_title),p_description,p_price,p_cost,p_stock,p_active,true) returning * into saved;
  insert into public.ct_admin_audit(actor_id,action,entity_id,details) values(p_actor,'product_created',p_id,jsonb_build_object('after',to_jsonb(saved)));
 else
  if not prev.demo_only or p_revision is distinct from prev.revision then return 'conflict'; end if;
  select coalesce(sum(quantity),0) into held from public.ct_orders where product_id=p_id and status in ('reserved','checkout_ready') and expires_at>clock_timestamp();
  if p_stock<held then return 'reserved'; end if;
  update public.ct_products set title=btrim(p_title),description=p_description,price_cents=p_price,cost_cents=p_cost,stock=p_stock,active=p_active where id=p_id returning * into saved;
  insert into public.ct_admin_audit(actor_id,action,entity_id,details) values(p_actor,'product_updated',p_id,jsonb_build_object('before',to_jsonb(prev),'after',to_jsonb(saved)));
 end if;
 return 'ok';
end $$;

create function public.ct_admin_note(p_actor uuid,p_order uuid,p_note text) returns text language plpgsql security invoker set search_path='' as $$
begin
 if p_actor is null or p_order is null or p_note is null or length(btrim(p_note)) not between 1 and 1000 then return 'invalid'; end if;
 if not exists(select 1 from public.ct_orders where id=p_order and test_mode) then return 'missing'; end if;
 insert into public.ct_admin_audit(actor_id,action,entity_id,details) values(p_actor,'order_note',p_order::text,jsonb_build_object('note',btrim(p_note)));
 return 'ok';
end $$;

create function public.ct_admin_snapshot(p_section text,p_offset integer,p_search text,p_status text)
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
   select id,product_id,title,quantity,total_cents,unit_cost_cents,created_at,expires_at,primary_payment_id,stock_debited,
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

create or replace function public.ct_inventory()
returns jsonb language sql stable security invoker set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'title',p.title,'description',p.description,'price_cents',p.price_cents,
 'available',greatest(0,p.stock-coalesce(r.held,0))) order by p.id),'[]'::jsonb)
 from public.ct_products p left join lateral (select sum(o.quantity) held from public.ct_orders o where o.product_id=p.id and o.status in ('reserved','checkout_ready') and o.expires_at>statement_timestamp()) r on true
 where p.active and p.demo_only
$$;
revoke all on function public.ct_product_revision(),public.ct_order_cost_snapshot(),public.ct_admin_product(uuid,text,text,text,integer,integer,integer,boolean,bigint),public.ct_admin_note(uuid,uuid,text),public.ct_admin_snapshot(text,integer,text,text) from public,anon,authenticated,service_role;
grant execute on function public.ct_product_revision(),public.ct_order_cost_snapshot(),public.ct_admin_product(uuid,text,text,text,integer,integer,integer,boolean,bigint),public.ct_admin_note(uuid,uuid,text),public.ct_admin_snapshot(text,integer,text,text) to service_role;
commit;
