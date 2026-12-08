\set ON_ERROR_STOP on
begin;
insert into public.ct_products(id,title,price_cents,stock,active,demo_only) values ('ct-payment-fixture','Payment fixture',3999,6,true,true);
do $$
declare a jsonb; b jsonb; oid uuid; late_id uuid; key_a uuid:=gen_random_uuid(); t timestamptz:=clock_timestamp();
begin
  a:=public.ct_reserve(key_a,'ct-payment-fixture',2); oid:=(a->'order'->>'id')::uuid;
  if not public.ct_attach_preference(oid,'pref-1','https://sandbox.mercadopago.com/test') then raise exception 'attach'; end if;
  if public.ct_reconcile_payment('101',oid,'pref-1','456','approved',7998,0,'BRL',t,true)<>'invalid' then raise exception 'live mode'; end if;
  if public.ct_reconcile_payment('101',oid,'wrong','456','approved',7998,0,'BRL',t,false)<>'conflict' then raise exception 'preference'; end if;
  if public.ct_reconcile_payment('101',oid,'pref-1','456','pending',7998,0,'BRL',t,false)<>'recorded' then raise exception 'pending'; end if;
  if public.ct_reconcile_payment('101',oid,'pref-1','456','approved',7998,0,'BRL',t+interval '1 second',false)<>'paid' then raise exception 'paid'; end if;
  if public.ct_reconcile_payment('101',oid,'pref-1','456','approved',7998,0,'BRL',t+interval '1 second',false)<>'duplicate' then raise exception 'duplicate'; end if;
  if public.ct_reconcile_payment('101',oid,'pref-1','456','pending',7998,0,'BRL',t,false)<>'stale' then raise exception 'stale'; end if;
  if (select stock from public.ct_products where id='ct-payment-fixture')<>4 then raise exception 'stock once'; end if;
  if public.ct_order_status(oid,key_a)->>'status'<>'paid' then raise exception 'status'; end if;
  if public.ct_reconcile_payment('102',oid,'pref-1','456','approved',7998,0,'BRL',t,false)<>'review_duplicate_payment' then raise exception 'second payment'; end if;
  if public.ct_reconcile_payment('101',oid,'pref-1','456','refunded',7998,7998,'BRL',t+interval '2 seconds',false)<>'refund' then raise exception 'refund'; end if;
  if (select stock from public.ct_products where id='ct-payment-fixture')<>4 then raise exception 'no auto restock'; end if;
  if public.ct_order_status(oid,key_a)->>'status'<>'review' then raise exception 'other payment still exposed'; end if;
  b:=public.ct_reserve(gen_random_uuid(),'ct-payment-fixture',4); late_id:=(b->'order'->>'id')::uuid;
  if not public.ct_attach_preference(late_id,'pref-2','https://sandbox.mercadopago.com/test') then raise exception 'attach late'; end if;
  update public.ct_orders set created_at=clock_timestamp()-interval '1 hour',expires_at=clock_timestamp()-interval '1 minute' where id=late_id;
  if public.ct_reconcile_payment('103',late_id,'pref-2','456','approved',15996,0,'BRL',t,false)<>'review_late' then raise exception 'late payment'; end if;
  if (select stock from public.ct_products where id='ct-payment-fixture')<>4 then raise exception 'late stock'; end if;
  b:=public.ct_reserve(gen_random_uuid(),'ct-payment-fixture',1); late_id:=(b->'order'->>'id')::uuid;
  if not public.ct_attach_preference(late_id,'pref-3','https://sandbox.mercadopago.com/test') then raise exception 'attach mismatch'; end if;
  if public.ct_reconcile_payment('104',late_id,'pref-3','456','approved',1,0,'BRL',t,false)<>'review_amount' then raise exception 'amount mismatch'; end if;
  if has_table_privilege('anon','public.ct_payments','SELECT') or has_function_privilege('authenticated','public.ct_reconcile_payment(text,uuid,text,text,text,bigint,bigint,text,timestamptz,boolean)','EXECUTE') then raise exception 'permissions'; end if;
end $$;
rollback;
