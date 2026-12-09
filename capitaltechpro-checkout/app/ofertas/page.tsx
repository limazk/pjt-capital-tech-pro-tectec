import type {Metadata} from "next";
import Link from "next/link";
import {getCatalog} from "@/lib/storefront-server";
import {money} from "@/lib/storefront";
import ProductVisual from "@/components/ProductVisual";
export const metadata:Metadata={title:"Campanhas e cupons | Capital Tech Pro",description:"Conheça as campanhas de demonstração de acessórios e carregadores.",robots:{index:false,follow:false}};
export const dynamic="force-dynamic";
export default async function Page(){
 let items:Awaited<ReturnType<typeof getCatalog>>["items"]=[];try{items=(await getCatalog()).items;}catch{}
 return <main className="mx-auto max-w-6xl px-5 py-12"><p className="text-xs tracking-widest text-blue-400">CAMPANHAS • HOMOLOGAÇÃO</p><h1 className="mt-3 text-4xl font-bold">Tecnologia para a sua rotina</h1><p className="mt-4 max-w-xl text-slate-300">Recebeu um cupom de teste? Adicione um produto ao carrinho e consulte o desconto antes de iniciar a simulação. Não há descontos comerciais ativos por padrão.</p><div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.map(p=><article key={p.id} className="rounded-xl border border-slate-800 p-4"><ProductVisual id={p.id}/><h2 className="mt-4 font-bold">{p.title}</h2><p className="mt-2 text-xl">{money(p.price_cents)}</p><Link href={"/produtos/"+p.id} className="mt-3 inline-block text-blue-400 underline">Ver produto</Link></article>)}</div>{!items.length&&<p className="mt-4 text-sm text-slate-400">Nenhum produto disponível para campanha neste momento.</p>}<Link href="/produtos" className="mt-8 inline-block rounded-lg bg-blue-600 px-5 py-3 font-semibold">Explorar catálogo</Link></main>;
}
