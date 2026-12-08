import Link from "next/link";
import {products,formatPrice} from "@/data/products";
import {databaseConfigured,inventory,type InventoryItem} from "@/lib/database";
export const dynamic="force-dynamic";
export default async function ProdutosPage(){
 let items:InventoryItem[]=[];let unavailable=false;
 if(databaseConfigured()){try{items=await inventory();}catch{unavailable=true;}}
 else items=products.map(p=>({id:p.id,title:p.title,description:p.description,price_cents:Math.round(p.price*100),available:0}));
 return <main className="mx-auto max-w-6xl px-6 py-16"><h1 className="mb-3 text-3xl font-bold">Produtos</h1><p className="mb-8 text-slate-400">Catálogo de demonstração. Vendas reais indisponíveis.</p>{unavailable?<p>Catálogo temporariamente indisponível.</p>:items.length===0?<p>Nenhum produto ativo para teste.</p>:<div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{items.map(p=><Link key={p.id} href={"/produtos/"+p.id} className="rounded-xl border border-slate-700 bg-slate-900 p-6 hover:border-blue-500"><p className="text-xs text-slate-400">DEMONSTRAÇÃO</p><h2 className="mt-3 text-xl font-semibold">{p.title}</h2><p className="mt-3 text-sm text-slate-300">{p.description}</p><p className="mt-5 text-xl font-bold text-blue-400">{formatPrice(p.price_cents/100)}</p><p className="text-xs text-slate-400">Disponíveis para teste: {p.available}</p></Link>)}</div>}</main>;
}
