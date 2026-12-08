"use client";
import { useEffect,useState } from "react";
export default function OrderStatus() {
  const [message,setMessage]=useState("Nenhum pedido de teste localizado neste navegador.");
  useEffect(()=>{
    const controller=new AbortController();
    async function load() {
      try {
        const raw=sessionStorage.getItem("ct-last-order");
        if (!raw) return;
        const res=await fetch("/api/pedido/status",{method:"POST",headers:{"Content-Type":"application/json"},body:raw,signal:controller.signal});
        if (!res.ok) throw new Error("Consulta indisponível");
        const data=await res.json();
        if (!controller.signal.aborted) setMessage(data.status==="expired"?"Reserva de teste expirada.":data.status==="checkout_ready"?"Checkout de teste registrado; pagamento não confirmado.":"Reserva de teste registrada; pagamento não confirmado.");
      } catch { if (!controller.signal.aborted) setMessage("Não foi possível consultar a reserva."); }
    }
    void load();
    return ()=>controller.abort();
  },[]);
  return <p role="status" className="mt-4 text-sm text-slate-300">{message}</p>;
}
