import Link from "next/link";
import { products,formatPrice } from "@/data/products";
import { databaseConfigured,inventory,type InventoryItem } from "@/lib/database";
export const dynamic="force-dynamic";
export default async function ProdutosPage() {
  let items:InventoryItem[]=[];
  if (databaseConfigured()) { try {items=await inventory();} catch { /* fail closed */ } }
  return <main className="mx-auto max-w-6xl px-6 py-16"><h1 className="mb-3 text-3xl font-bold">Produtos</h1><p className="mb-8 text-slate-400">Catálogo de demonstração. Vendas reais indisponíveis.</p><div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{products.map(product=>{const item=items.find(p=>p.id===product.id);return <Link key={product.id} href={`/produtos/${product.id}`} className="rounded-xl border border-slate-700 bg-slate-900 p-6 hover:border-blue-500"><p className="text-xs text-slate-400">EM VERIFICAÇÃO</p><h2 className="mt-3 text-xl font-semibold">{item?.title ?? product.title}</h2><p className="mt-3 text-sm text-slate-300">{product.description}</p><p className="mt-5 text-xl font-bold text-blue-400">{formatPrice(item ? item.price_cents/100 : product.price)}</p><p className="text-xs text-slate-400">{item ? `Disponíveis para teste: ${item.available}` : "Preço histórico de referência."}</p></Link>})}</div></main>;
}
