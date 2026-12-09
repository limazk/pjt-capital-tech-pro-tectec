// Server-side only: never import into a client component.
export type InventoryItem = { id: string; title: string; description?: string; price_cents: number; available: number };
export type Order = { id: string; product_id: string; title: string; quantity: number; unit_price_cents: number; total_cents: number; expires_at: string; created_at: string; checkout_url: string | null; shipping_cents?: number; discount_unit_cents?: number; coupon_code?: string|null; fulfillment?: "legacy" | "pickup" | "delivery"; status: "reserved" | "checkout_ready" | "expired" | "paid" | "review" | "refunded" | "disputed" };
type Reservation = { code: "created" | "existing"; order: Order } | { code: "invalid" | "conflict" | "expired" | "unavailable" | "stock" | "price_changed" | "coupon_changed" };
export function databaseConfigured() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVER_KEY);
}
type RpcName = "ct_reserve" | "ct_attach_preference" | "ct_order_status" | "ct_inventory" | "ct_reconcile_payment" | "ct_admin_snapshot" | "ct_admin_product" | "ct_admin_note" | "ct_reserve_delivery" | "ct_coupon_quote" | "ct_marketing_reserve" | "ct_campaign_event" | "ct_marketing_report" | "ct_admin_coupons" | "ct_admin_coupon";
async function rpc<T>(name: RpcName, body: Record<string, unknown>): Promise<T> {
  const key = process.env.SUPABASE_SERVER_KEY;
  const url = new URL(process.env.SUPABASE_URL ?? "");
  if (!key || url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) throw new Error("Banco não configurado.");
  const headers: Record<string,string> = { apikey: key, "Content-Type":"application/json" };
  if (!key.startsWith("sb_secret_")) headers.Authorization = `Bearer ${key}`;
  const res = await fetch(new URL(`/rest/v1/rpc/${name}`, url), {
    method:"POST", headers, body:JSON.stringify(body), cache:"no-store", redirect:"error", signal:AbortSignal.timeout(8000)
  });
  if (!res.ok) throw new Error("Falha na operação de banco.");
  return await res.json() as T;
}
export function reserveOrder(requestId:string, productId:string, quantity:number) {
  return rpc<Reservation>("ct_reserve",{p_request_id:requestId,p_product_id:productId,p_quantity:quantity});
}
export function attachPreference(orderId:string, preferenceId:string, checkoutUrl:string) {
  return rpc<boolean>("ct_attach_preference",{p_order_id:orderId,p_preference_id:preferenceId,p_checkout_url:checkoutUrl});
}
export function orderStatus(orderId:string, requestId:string) {
  return rpc<Record<string,unknown>|null>("ct_order_status",{p_order_id:orderId,p_request_id:requestId});
}
export function inventory() {
  return rpc<InventoryItem[]>("ct_inventory",{});
}

export function reconcilePayment(payment: import("./payment-validation").VerifiedPayment) {
  return rpc<string>("ct_reconcile_payment",{
    p_payment_id:payment.paymentId,p_order_id:payment.orderId,p_preference_id:payment.preferenceId,
    p_collector_id:payment.collectorId,p_status:payment.status,p_amount_cents:payment.amountCents,
    p_refunded_cents:payment.refundedCents,p_currency:payment.currency,p_updated_at:payment.updatedAt,p_live_mode:payment.liveMode
  });
}

export function adminSnapshot(section:string,offset:number,search:string,status:string){
 return rpc<unknown>("ct_admin_snapshot",{p_section:section,p_offset:offset,p_search:search,p_status:status});
}
export function adminProduct(actor:string,x:import("./admin-validation").ProductInput){
 return rpc<string>("ct_admin_product",{p_actor:actor,p_id:x.id,p_title:x.title,p_description:x.description,p_price:x.priceCents,p_cost:x.costCents,p_stock:x.stock,p_active:x.active,p_revision:x.revision});
}
export function adminNote(actor:string,order:string,note:string){
 return rpc<string>("ct_admin_note",{p_actor:actor,p_order:order,p_note:note});
}

export function reserveDelivery(requestId:string,productId:string,quantity:number,priceCents:number,quote:import("./storefront").ShippingQuote){
 return rpc<Reservation>("ct_reserve_delivery",{p_request_id:requestId,p_product_id:productId,p_quantity:quantity,p_price_cents:priceCents,p_fulfillment:quote.method,p_shipping_cents:quote.costCents,p_zone:quote.zone});
}

export function couponQuote(code:string,id:string,price:number){return rpc<import("./marketing").CouponQuote|null>("ct_coupon_quote",{p_code:code,p_product_id:id,p_price:price});}
export function reserveMarketing(requestId:string,id:string,quantity:number,price:number,q:import("./storefront").ShippingQuote,coupon:string|null,discount:number,session:string|null){
 return rpc<Reservation>("ct_marketing_reserve",{p_request_id:requestId,p_product_id:id,p_quantity:quantity,p_price_cents:price,p_fulfillment:q.method,p_shipping_cents:q.costCents,p_zone:q.zone,p_coupon:coupon,p_discount:discount,p_session:session});
}
export function campaignEvent(session:string,source:string,campaign:string,event:string){return rpc<boolean>("ct_campaign_event",{p_session:session,p_source:source,p_campaign:campaign,p_event:event});}
export function marketingReport(){return rpc<{source:string;campaign:string;visits:number;carts:number;checkouts:number;paid:number}[]>("ct_marketing_report",{});}
export function adminCoupons(){return rpc<Record<string,unknown>[]>("ct_admin_coupons",{});}
export function adminCoupon(actor:string,x:{code:string;percent:number;product:string|null;days:number;max:number;active:boolean;pause:boolean}){
 return rpc<string>("ct_admin_coupon",{p_actor:actor,p_code:x.code,p_percent:x.percent,p_product:x.product,p_days:x.days,p_max:x.max,p_active:x.active,p_pause:x.pause});
}
