import { notFound } from "next/navigation";
import { getProductById, products, formatPrice } from "@/data/products";
import CheckoutButton from "@/components/CheckoutButton";
import { testCheckoutConfigured } from "@/lib/checkout";
import { databaseConfigured,inventory,type InventoryItem } from "@/lib/database";
export function generateStaticParams() { return products.map(p=>({id:p.id})); }
export const dynamic="force-dynamic";
export default async function ProdutoPage({params}:{params:Promise<{id:string}>}) {
  const product=getProductById((await params).id);
  if (!product) return notFound();
  let item: InventoryItem | undefined;
  if (databaseConfigured()) { try { item=(await inventory()).find(p=>p.id===product.id); } catch { /* fail closed */ } }
  const enabled=Boolean(item && item.available>0 && testCheckoutConfigured());
  return <main className="mx-auto max-w-3xl px-6 py-16"><h1 className="text-3xl font-bold">{item?.title ?? product.title}</h1><p className="mt-4 text-slate-300">{product.description}</p><p className="mt-6 text-3xl font-bold text-blue-400">{formatPrice(item ? item.price_cents/100 : product.price)}</p><p className="mt-2 text-sm text-slate-400">{item ? `Disponíveis para simulação: ${item.available}. ` : "Preço histórico de referência. "}Vendas reais bloqueadas.</p><div className="mt-8 max-w-xs">{enabled && item ? <CheckoutButton productId={product.id} available={item.available}/> : <p className="rounded-lg border border-slate-700 p-3 text-slate-300">Compra indisponível no momento.</p>}</div></main>;
}
