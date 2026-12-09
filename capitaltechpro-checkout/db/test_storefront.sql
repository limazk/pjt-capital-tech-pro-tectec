\set ON_ERROR_STOP on
begin;
insert into public.ct_products(id,title,price_cents,stock,active,demo_only) values('ct-store-fixture','Store test',3999,6,true,true);
do $$
declare k uuid:=gen_random_uuid(); a jsonb; oid uuid; t timestamptz:=clock_timestamp();
begin
 if public.ct_reserve_delivery(k,'ct-store-fixture',2,3998,'delivery',500,'73')->>'code'<>'price_changed' then raise exception 'price mismatch'; end if;
 a:=public.ct_reserve_delivery(k,'ct-store-fixture',2,3999,'delivery',500,'73');
 if a->>'code'<>'created' or (a->'order'->>'shipping_cents')::integer<>500 then raise exception 'reserve'; end if;
 oid:=(a->'order'->>'id')::uuid;
 if public.ct_reserve_delivery(k,'ct-store-fixture',2,3999,'delivery',500,'73')->>'code'<>'existing' then raise exception 'retry'; end if;
 if public.ct_reserve_delivery(k,'ct-store-fixture',2,3999,'pickup',0,null)->>'code'<>'conflict' then raise exception 'changed quote'; end if;
 if public.ct_reserve_delivery(gen_random_uuid(),'ct-store-fixture',5,3999,'pickup',0,null)->>'code'<>'stock' then raise exception 'oversell'; end if;
 if (public.ct_order_status(oid,k)->>'payable_cents')::integer<>8498 then raise exception 'total'; end if;
 if not public.ct_attach_preference(oid,'ct-store-pref','https://sandbox.mercadopago.com/test') then raise exception 'attach'; end if;
 if public.ct_reconcile_payment('9101',oid,'ct-store-pref','456','approved',8498,0,'BRL',t,false)<>'paid' then raise exception 'shipping reconciliation'; end if;
 if (select stock from public.ct_products where id='ct-store-fixture')<>4 then raise exception 'stock debit'; end if;
 if has_function_privilege('anon','public.ct_reserve_delivery(uuid,text,integer,integer,text,integer,text)','EXECUTE') then raise exception 'permission'; end if;
end $$;
rollback;
