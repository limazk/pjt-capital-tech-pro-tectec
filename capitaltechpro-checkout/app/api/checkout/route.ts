import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getTestPreference } from "@/lib/mercadopago";
import { testCheckoutConfigured, validCheckoutInput } from "@/lib/checkout";
import { getProductById } from "@/data/products";
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  if (!testCheckoutConfigured()) return NextResponse.json({ error: "Vendas indisponíveis. Checkout de teste desabilitado." }, { status: 503 });
  let input: unknown;
  try { input = await req.json(); } catch { return NextResponse.json({ error: "JSON inválido." }, { status: 400 }); }
  if (!validCheckoutInput(input)) return NextResponse.json({ error: "Produto e quantidade inteira válida são obrigatórios." }, { status: 400 });
  const product = getProductById(input.productId);
  if (!product || !product.demoOnly) return NextResponse.json({ error: "Produto de teste não encontrado." }, { status: 404 });
  if (input.quantity > product.stock) return NextResponse.json({ error: "Quantidade acima do limite de demonstração." }, { status: 409 });
  try {
    const site = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "");
    if (site.protocol !== "https:" || site.username || site.password || site.pathname !== "/" || site.search || site.hash) throw new Error("URL pública HTTPS obrigatória.");
    const base = site.origin;
    const orderId = `test-${randomUUID()}`;
    const preference = await getTestPreference().create({ body: {
      items: [{ id: product.id, title: product.title, quantity: input.quantity, unit_price: product.price, currency_id: "BRL" }],
      payment_methods: { installments: 12 },
      back_urls: { success: `${base}/pedido/sucesso`, failure: `${base}/pedido/erro`, pending: `${base}/pedido/pendente` },
      auto_return: "approved", external_reference: orderId
    } });
    const checkout = new URL(preference.sandbox_init_point ?? "");
    if (checkout.protocol !== "https:" || !["sandbox.mercadopago.com.br","sandbox.mercadopago.com","www.mercadopago.com.br","www.mercadopago.com"].includes(checkout.hostname) || checkout.username || checkout.password) throw new Error("URL de teste inválida.");
    return NextResponse.json({ init_point: checkout.href, orderId });
  } catch {
    return NextResponse.json({ error: "Não foi possível iniciar o pagamento de teste." }, { status: 502 });
  }
}
