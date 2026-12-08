"use client";
import { useRef, useState } from "react";
export default function CheckoutButton({ productId, available }: { productId:string; available:number }) {
  const busy = useRef(false);
  const request = useRef<string|null>(null);
  const [quantity,setQuantity] = useState(1);
  const [loading,setLoading] = useState(false);
  const [error,setError] = useState("");
  async function handleClick() {
    if (busy.current) return;
    busy.current=true; setLoading(true); setError("");
    try {
      request.current ??= crypto.randomUUID();
      const res = await fetch("/api/checkout",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({productId,quantity,requestId:request.current})});
      const data = await res.json();
      if (!res.ok) {
        if ([400,404,410].includes(res.status) || (res.status===409 && data.error==="Estoque de teste insuficiente.")) request.current=null;
        throw new Error(data.error || "Erro ao iniciar teste.");
      }
      if (typeof data.init_point!=="string" || !data.init_point.startsWith("https://")) throw new Error("Link inválido.");
      try { sessionStorage.setItem("ct-last-order",JSON.stringify({orderId:data.orderId,requestId:request.current})); } catch { /* browser storage may be unavailable */ }
      window.location.assign(data.init_point);
    } catch (err) { setError(err instanceof Error ? err.message : "Erro inesperado."); busy.current=false; setLoading(false); }
  }
  return <div><label className="block text-sm mb-2">Quantidade de teste<select value={quantity} disabled={loading || request.current!==null} onChange={e=>setQuantity(Number(e.target.value))} className="block w-full rounded-lg border border-slate-700 bg-slate-900 p-2 mt-1">{Array.from({length:Math.min(20,available)},(_,i)=><option key={i+1} value={i+1}>{i+1}</option>)}</select></label><button type="button" onClick={handleClick} disabled={loading || available<1} className="w-full rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white disabled:opacity-60">{loading?"Redirecionando...":"Simular checkout (teste)"}</button>{error && <p role="alert" className="mt-2 text-sm text-red-400">{error}</p>}</div>;
}
