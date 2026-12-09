"use client";
import {useState} from "react";
import Link from "next/link";
import {trackCart} from "@/lib/marketing-client";
import {useCart} from "./CartProvider";
export default function AddToCart({id,available,preview=false}:{id:string;available:number;preview?:boolean}){
 const {add,ready,lines}=useCart();const [quantity,setQuantity]=useState(1),[notice,setNotice]=useState(false);
 const cap=preview?20:Math.min(20,available),already=lines.find(x=>x.id===id)?.quantity??0,remaining=Math.max(0,cap-already),full=lines.length>=20&&!lines.some(x=>x.id===id);
 return <div className="mt-5 space-y-3">{remaining>0&&<label className="block text-sm">Quantidade<select className="ml-3 rounded-lg border border-slate-700 bg-slate-900 p-2" value={Math.min(quantity,remaining)} onChange={e=>setQuantity(Number(e.target.value))}>{Array.from({length:remaining},(_,i)=><option key={i+1}>{i+1}</option>)}</select></label>}<button disabled={!ready||remaining===0||full} onClick={()=>{add(id,Math.min(quantity,remaining),cap);setNotice(true);trackCart();}} className="w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold disabled:opacity-40">Adicionar ao carrinho</button>{notice&&<p role="status" className="text-sm text-emerald-300">Item adicionado. <Link href="/carrinho" className="underline">Ver carrinho</Link></p>}{preview&&<p className="text-xs text-slate-400">Prévia sem estoque confirmado; pagamento indisponível.</p>}</div>;
}
