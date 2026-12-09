// Server-side only: never import into a client component.
export type InventoryItem = { id: string; title: string; description?: string; price_cents: number; available: number };
export type Order = { id: string; product_id: string; title: string; quantity: number; unit_price_cents: number; total_cents: number; expires_at: string; created_at: string; checkout_url: string | null; shipping_cents?: number; fulfillment?: "legacy" | "pickup" | "delivery"; status: "reserved" | "checkout_ready" | "expired" | "paid" | "review" | "refunded" | "disputed" };
type Reservation = { code: "created" | "existing"; order: Order } | { code: "invalid" | "conflict" | "expired" | "unavailable" | "stock" | "price_changed" };
export function databaseConfigured() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVER_KEY);
}
type RpcName = "ct_reserve" | "ct_attach_preference" | "ct_order_status" | "ct_inventory" | "ct_reconcile_payment" | "ct_admin_snapshot" | "ct_admin_product" | "ct_admin_note" | "ct_reserve_delivery";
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
