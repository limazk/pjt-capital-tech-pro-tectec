\set ON_ERROR_STOP on
begin;
insert into public.ct_products(id,title,price_cents,stock,active,demo_only) values('ct-promo-fixture','Promo',3999,6,true,true);
do $$
declare actor uuid:=gen_random_uuid(); k uuid:=gen_random_uuid(); s uuid:=gen_random_uuid(); a jsonb; oid uuid; t timestamptz:=clock_timestamp();
begin
 if public.ct_admin_coupon(actor,'TEST10',10,'ct-promo-fixture',1,1,true,false)<>'ok' then raise exception 'coupon create'; end if;
 if (public.ct_coupon_quote('TEST10','ct-promo-fixture',3999)->>'discountUnitCents')::integer<>399 then raise exception 'quote'; end if;
 if not public.ct_campaign_event(s,'tiktok','bio','visit') or not public.ct_campaign_event(s,'tiktok','bio','cart') then raise exception 'events'; end if;
 if public.ct_marketing_reserve(k,'ct-promo-fixture',2,3999,'delivery',500,'73','TEST10',500,s)->>'code'<>'coupon_changed' then raise exception 'tampered discount'; end if;
 a:=public.ct_marketing_reserve(k,'ct-promo-fixture',2,3999,'delivery',500,'73','TEST10',399,s);
 if a->>'code'<>'created' then raise exception 'reservation'; end if; oid:=(a->'order'->>'id')::uuid;
 if public.ct_marketing_reserve(k,'ct-promo-fixture',2,3999,'delivery',500,'73','TEST10',399,s)->>'code'<>'existing' then raise exception 'retry'; end if;
 if public.ct_marketing_reserve(gen_random_uuid(),'ct-promo-fixture',1,3999,'pickup',0,null,'TEST10',399,s)->>'code'<>'coupon_changed' then raise exception 'cap'; end if;
 if (public.ct_order_status(oid,k)->>'payable_cents')::integer<>7700 then raise exception 'total'; end if;
 if not public.ct_attach_preference(oid,'ct-promo-pref','https://sandbox.mercadopago.com/test') then raise exception 'attach'; end if;
 if public.ct_reconcile_payment('9901',oid,'ct-promo-pref','456','approved',7700,0,'BRL',t,false)<>'paid' then raise exception 'discount reconciliation'; end if;
 if (select stock from public.ct_products where id='ct-promo-fixture')<>4 then raise exception 'stock'; end if;
 if not exists(select 1 from public.ct_campaign_orders where order_id=oid and session_id=s) then raise exception 'attribution'; end if;
 perform public.ct_campaign_event(s,'tiktok','bio','forget');
 if exists(select 1 from public.ct_campaign_orders where session_id=s) then raise exception 'withdrawal'; end if;
 if public.ct_admin_coupon(actor,'TEST10',1,null,1,1,false,true)<>'ok' then raise exception 'pause'; end if;
 if (select count(*) from public.ct_admin_audit where actor_id=actor and entity_id='TEST10')<>2 then raise exception 'coupon audit'; end if;
 if has_function_privilege('anon','public.ct_marketing_report()','EXECUTE') or has_table_privilege('authenticated','public.ct_campaign_sessions','SELECT') then raise exception 'permission'; end if;
end $$;
rollback;
