#!/usr/bin/env bash
set -euo pipefail
: "${DATABASE_URL:?Use apenas um banco descartável}"
sku="ct-race-fixture"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -c "insert into public.ct_products(id,title,price_cents,stock,active,demo_only) values ('$sku','Race fixture',3999,1,true,true)"
tmp="$(mktemp -d)"
cleanup(){ psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -c "delete from public.ct_orders where product_id='$sku'; delete from public.ct_products where id='$sku';"; rm -rf "$tmp"; }
trap cleanup EXIT
for i in 1 2; do
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -Atq -c "select public.ct_reserve(gen_random_uuid(),'$sku',1)->>'code'" > "$tmp/$i" &
  if [ "$i" = 1 ]; then pid1=$!; else pid2=$!; fi
done
wait "$pid1"; wait "$pid2"
actual="$(cat "$tmp/1" "$tmp/2" | sort | tr '\n' ' ')"
test "$actual" = "created stock "
echo "PASS: concurrent reservations do not oversell"
