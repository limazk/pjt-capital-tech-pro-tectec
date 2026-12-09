import { NextRequest, NextResponse } from "next/server";
import { getTestPreference } from "@/lib/mercadopago";
import { testCheckoutConfigured, validCheckoutInput } from "@/lib/checkout";
import { databaseConfigured, reserveOrder, reserveDelivery, attachPreference } from "@/lib/database";
import { validUuid, sandboxUrl } from "@/lib/order-input";
import { reconciliationConfigured } from "@/lib/payment-provider";
import { shippingQuote } from "@/lib/storefront-server";
export const runtime = "nodejs";
const error = (message: string, status: number) => NextResponse.json({error:message},{status});
export async function POST(req: NextRequest) {
  if (!testCheckoutConfigured() || !databaseConfigured()) return error("Checkout de teste indisponível.",503);
  let input: unknown;
  try { input = await req.json(); } catch { return error("JSON inválido.",400); }
  if (!validCheckoutInput(input) || !("requestId" in input) || !validUuid(input.requestId)) return error("Produto, quantidade e identificador de tentativa inválidos.",400);
  try {
    const site = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "");
    if (site.protocol !== "https:" || site.username || site.password || site.pathname !== "/" || site.search || site.hash) throw new Error("URL pública HTTPS obrigatória.");
    const base = site.origin;
    const detail=input as Record<string,unknown>;
    const legacy=detail.fulfillment===undefined && process.env.CT_LEGACY_TEST_CHECKOUT==="true";
    const quote=legacy?null:shippingQuote(detail.fulfillment,detail.cep);
    if(!legacy&&(!quote||typeof detail.shippingCents!=="number"||detail.shippingCents!==quote.costCents||typeof detail.priceCents!=="number"||!Number.isSafeInteger(detail.priceCents)||detail.priceCents<1||detail.priceCents>100000000))return error("Preço ou frete inválido. Atualize a cotação.",409);
    const result=legacy?await reserveOrder(input.requestId,input.productId,input.quantity):await reserveDelivery(input.requestId,input.productId,input.quantity,detail.priceCents as number,quote!);
    if (result.code !== "created" && result.code !== "existing") {
      if (result.code === "price_changed") return error("Preço alterado. Atualize o carrinho.",409);
      if (result.code === "invalid") return error("Dados inválidos.",400);
      if (result.code === "unavailable") return error("Produto de teste indisponível.",404);
      if (result.code === "expired") return error("Reserva expirada. Inicie uma nova tentativa.",410);
      return error(result.code === "stock" ? "Estoque de teste insuficiente." : "Identificador já utilizado.",409);
    }
    const order = result.order;
    if (result.code === "existing") {
      if (order.status === "checkout_ready" && order.checkout_url) return NextResponse.json({init_point:sandboxUrl(order.checkout_url),orderId:order.id,expiresAt:order.expires_at});
      return error("Tentativa já registrada. Aguarde ou reinicie após expirar.",409);
    }
    // Only the caller that created the reservation can create a preference.
    // On ambiguous provider failure, keep the reservation until expiry; never retry blindly.
    const preference = await getTestPreference().create({body:{
      items:[{id:order.product_id,title:order.title,quantity:order.quantity,unit_price:order.unit_price_cents/100,currency_id:"BRL"}],
      payment_methods:{installments:12},
      ...((order.shipping_cents??0)>0?{shipments:{cost:order.shipping_cents!/100,mode:"not_specified" as const}}:{}),
      back_urls:{success:`${base}/pedido/sucesso`,failure:`${base}/pedido/erro`,pending:`${base}/pedido/pendente`},
      auto_return:"approved",external_reference:order.id,expires:true,
      ...(reconciliationConfigured()?{notification_url:`${base}/api/webhook?source_news=webhooks`}:{}),
      expiration_date_from:order.created_at,expiration_date_to:order.expires_at
    }});
    const checkout = sandboxUrl(preference.sandbox_init_point);
    if (!preference.id || !await attachPreference(order.id,preference.id,checkout)) throw new Error("Reserva não vinculada.");
    return NextResponse.json({init_point:checkout,orderId:order.id,expiresAt:order.expires_at});
  } catch {
    return error("Não foi possível iniciar ou recuperar o checkout de teste. A reserva pode permanecer até expirar.",502);
  }
}
