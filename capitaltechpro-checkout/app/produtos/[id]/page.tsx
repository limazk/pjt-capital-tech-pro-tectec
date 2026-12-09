import {notFound} from "next/navigation";
import Link from "next/link";
import {getCatalog} from "@/lib/storefront-server";
import {money} from "@/lib/storefront";
import AddToCart from "@/components/AddToCart";
import ProductVisual from "@/components/ProductVisual";
export async function generateMetadata({params}:{params:Promise<{id:string}>}){try{const {id}=await params;const c=await getCatalog();const p=c.items.find(x=>x.id===id);return {title:p?.title??"Produto",description:p?.description??"Catálogo em homologação",robots:{index:false,follow:false},openGraph:{title:p?.title??"Produto",description:p?.description??"Catálogo em homologação"}};}catch{return {title:"Produto",robots:{index:false,follow:false}};}}
export const dynamic="force-dynamic";
export default async function ProdutoPage({params}:{params:Promise<{id:string}>}){
 const {id}=await params;let catalog;try{catalog=await getCatalog();}catch{return <main className="p-8">Catálogo indisponível.</main>;}
 const p=catalog.items.find(x=>x.id===id);if(!p)return notFound();
 return <main className="mx-auto max-w-5xl px-5 py-12"><Link href="/produtos" className="text-sm text-blue-400">Voltar ao catálogo</Link><div className="mt-6 grid gap-8 md:grid-cols-2"><ProductVisual id={p.id}/><div><p className="text-xs font-semibold text-amber-300">PRODUTO EM HOMOLOGAÇÃO</p><h1 className="mt-3 text-3xl font-bold">{p.title}</h1><p className="mt-4 text-slate-300">{p.description}</p><p className="mt-6 text-4xl font-bold">{money(p.price_cents)}</p><p className="mt-3 text-sm text-slate-400">{p.preview?"Preço histórico; estoque não confirmado.":p.available+" unidades disponíveis para simulação."}</p><AddToCart id={p.id} available={p.available} preview={p.preview}/><p className="mt-4 text-xs text-slate-400">Especificações, disponibilidade comercial e homologação sujeitas a conferência. Não realizamos vendas reais nesta versão.</p></div></div></main>;
}
