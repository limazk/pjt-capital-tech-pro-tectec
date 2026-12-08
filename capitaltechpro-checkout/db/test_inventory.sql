-- Run only on a disposable database after 001_inventory_orders.sql.
-- All fixture changes roll back.
\set ON_ERROR_STOP on
begin;
insert into public.ct_products(id,title,price_cents,stock,active,demo_only)
values ('ct-test-fixture','Fixture',3999,6,true,true);
do $$
declare
  a jsonb; b jsonb; oid uuid; key_a uuid := gen_random_uuid(); key_b uuid := gen_random_uuid();
begin
  if public.ct_reserve(gen_random_uuid(),'carregador-le-407',1)->>'code' <> 'unavailable' then raise exception 'inactive seed'; end if;
  if public.ct_reserve(gen_random_uuid(),'ct-test-fixture',0)->>'code' <> 'invalid' then raise exception 'invalid quantity'; end if;
  a:=public.ct_reserve(key_a,'ct-test-fixture',4);
  if a->>'code' <> 'created' or (a->'order'->>'total_cents')::bigint <> 15996 then raise exception 'reservation/price'; end if;
  oid:=(a->'order'->>'id')::uuid;
  b:=public.ct_reserve(key_a,'ct-test-fixture',4);
  if b->>'code' <> 'existing' or b->'order'->>'id' <> oid::text then raise exception 'idempotency'; end if;
  if public.ct_reserve(key_a,'ct-test-fixture',3)->>'code' <> 'conflict' then raise exception 'conflicting retry'; end if;
  if public.ct_reserve(key_b,'ct-test-fixture',3)->>'code' <> 'stock' then raise exception 'oversell'; end if;
  if not public.ct_attach_preference(oid,'ct-fixture-preference','https://sandbox.mercadopago.com/test') then raise exception 'attach'; end if;
  if public.ct_attach_preference(oid,'ct-fixture-preference-2','https://sandbox.mercadopago.com/test') then raise exception 'duplicate preference'; end if;
  if public.ct_order_status(oid,gen_random_uuid()) is not null then raise exception 'unauthorized status'; end if;
  if public.ct_order_status(oid,key_a)->>'status' <> 'checkout_ready' then raise exception 'status'; end if;
  update public.ct_orders set created_at=clock_timestamp()-interval '1 hour',expires_at=clock_timestamp()-interval '1 minute' where id=oid;
  if public.ct_order_status(oid,key_a)->>'status' <> 'expired' then raise exception 'expired status'; end if;
  if public.ct_reserve(key_a,'ct-test-fixture',4)->>'code' <> 'expired' then raise exception 'expired retry'; end if;
  if public.ct_reserve(key_b,'ct-test-fixture',6)->>'code' <> 'created' then raise exception 'stock not released'; end if;
  if has_table_privilege('anon','public.ct_orders','SELECT') or has_table_privilege('authenticated','public.ct_orders','SELECT') or has_function_privilege('anon','public.ct_reserve(uuid,text,integer)','EXECUTE') or has_function_privilege('authenticated','public.ct_reserve(uuid,text,integer)','EXECUTE') then raise exception 'privilege leak'; end if;
end $$;
rollback;
