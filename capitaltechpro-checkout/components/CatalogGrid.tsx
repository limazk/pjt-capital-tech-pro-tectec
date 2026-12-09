"use client";
import {useMemo,useState} from "react";
import Link from "next/link";
import {money,type StoreProduct} from "@/lib/storefront";
import ProductVisual from "./ProductVisual";
import AddToCart from "./AddToCart";
export default function CatalogGrid({items}:{items:StoreProduct[]}){
 const [search,setSearch]=useState(""),[sort,setSort]=useState("name"),[inStock,setInStock]=useState(false);
 const filtered=useMemo(()=>items.filter(p=>(p.title+" "+p.id+" "+(p.description??"")).toLowerCase().includes(search.trim().toLowerCase())&&(!inStock||p.available>0)).sort((a,b)=>sort==="low"?a.price_cents-b.price_cents:sort==="high"?b.price_cents-a.price_cents:a.title.localeCompare(b.title,"pt-BR")),[items,search,sort,inStock]);
 return <><div className="mb-8 grid gap-3 rounded-xl border border-slate-800 p-4 sm:grid-cols-3"><input aria-label="Buscar produtos" className="rounded-lg border border-slate-700 bg-slate-900 p-3" placeholder="Buscar produtos" value={search} onChange={e=>setSearch(e.target.value)}/><select aria-label="Ordenar produtos" className="rounded-lg border border-slate-700 bg-slate-900 p-3" value={sort} onChange={e=>setSort(e.target.value)}><option value="name">Nome</option><option value="low">Menor preço</option><option value="high">Maior preço</option></select><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={inStock} onChange={e=>setInStock(e.target.checked)}/> Disponíveis para teste</label></div>{!filtered.length?<p role="status">Nenhum produto encontrado.</p>:<div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{filtered.map(p=><article key={p.id} className="flex flex-col rounded-2xl border border-slate-800 bg-slate-900/60 p-4"><Link href={"/produtos/"+p.id}><ProductVisual id={p.id}/><h2 className="mt-4 text-lg font-semibold">{p.title}</h2></Link><p className="mt-2 grow text-sm text-slate-400">{p.description}</p><p className="mt-4 text-2xl font-bold">{money(p.price_cents)}</p><p className="mt-1 text-xs text-slate-400">{p.preview?"Preço histórico":p.available+" disponíveis para simulação"}</p><AddToCart id={p.id} available={p.available} preview={p.preview}/></article>)}</div>}</>;
}
