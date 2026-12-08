\set ON_ERROR_STOP on
begin;
do $$
declare actor uuid:=gen_random_uuid(); a jsonb; oid uuid; v bigint; snap jsonb;
begin
 if public.ct_admin_product(actor,'ct-admin-fixture','Fixture','Demo',3999,2000,6,true,null)<>'ok' then raise exception 'create'; end if;
 if public.ct_admin_product(actor,'ct-admin-fixture','Duplicate','',3999,null,6,true,null)<>'conflict' then raise exception 'duplicate'; end if;
 a:=public.ct_reserve(gen_random_uuid(),'ct-admin-fixture',4); oid:=(a->'order'->>'id')::uuid;
 if (select unit_cost_cents from public.ct_orders where id=oid)<>2000 then raise exception 'cost snapshot'; end if;
 select revision into v from public.ct_products where id='ct-admin-fixture';
 if public.ct_admin_product(actor,'ct-admin-fixture','Fixture','Demo',4999,2500,3,true,v)<>'reserved' then raise exception 'reservation protection'; end if;
 if public.ct_admin_product(actor,'ct-admin-fixture','Fixture','Demo',4999,2500,6,true,v)<>'ok' then raise exception 'update'; end if;
 if public.ct_admin_product(actor,'ct-admin-fixture','Fixture','Demo',4999,2500,6,true,v)<>'conflict' then raise exception 'revision'; end if;
 if (select unit_cost_cents from public.ct_orders where id=oid)<>2000 then raise exception 'historical cost'; end if;
 if public.ct_admin_note(actor,oid,'Review note')<>'ok' then raise exception 'note'; end if;
 if (select status from public.ct_orders where id=oid)<>'reserved' then raise exception 'note changed status'; end if;
 snap:=public.ct_admin_snapshot('products',0,'ct-admin-fixture','');
 if (snap->>'total')::integer<>1 or (snap->'rows'->0->>'available')::integer<>2 then raise exception 'snapshot'; end if;
 if (select count(*) from public.ct_admin_audit where actor_id=actor)<>3 then raise exception 'audit'; end if;
 if has_table_privilege('anon','public.ct_admin_audit','SELECT') or has_table_privilege('service_role','public.ct_admin_audit','UPDATE') or has_function_privilege('authenticated','public.ct_admin_snapshot(text,integer,text,text)','EXECUTE') then raise exception 'permissions'; end if;
end $$;
rollback;
