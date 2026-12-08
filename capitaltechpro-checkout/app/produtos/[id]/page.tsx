import { notFound } from "next/navigation";
import { getProductById, products, formatPrice } from "@/data/products";
import CheckoutButton from "@/components/CheckoutButton";
import { testCheckoutConfigured } from "@/lib/checkout";
export function generateStaticParams() { return products.map(p => ({ id: p.id })); }
export const dynamic = "force-dynamic";
export default async function ProdutoPage({ params }: { params: Promise<{ id: string }> }) {
  const product = getProductById((await params).id);
  if (!product) return notFound();
  return <main className="mx-auto max-w-3xl px-6 py-16"><h1 className="text-3xl font-bold">{product.title}</h1><p className="mt-4 text-slate-300">{product.description}</p><p className="mt-6 text-3xl font-bold text-blue-400">{formatPrice(product.price)}</p><p className="mt-2 text-sm text-slate-400">Preço de referência. Estoque e especificações não confirmados. Vendas reais bloqueadas.</p><div className="mt-8 max-w-xs">{testCheckoutConfigured() ? <CheckoutButton productId={product.id} /> : <p className="rounded-lg border border-slate-700 p-3 text-slate-300">Compra indisponível no momento.</p>}</div></main>;
}
