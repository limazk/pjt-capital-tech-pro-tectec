"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
const messages:Record<string,string>={
  paid:"Pagamento de teste confirmado pelo servidor. Nenhuma venda real realizada.",
  review:"Pagamento de teste em revisão manual. Não há autorização para entrega.",
  refunded:"Estorno de teste registrado. Estoque não devolvido automaticamente.",
  disputed:"Contestação de teste registrada. Não há autorização para entrega.",
  expired:"Reserva de teste expirada.",
  checkout_ready:"Checkout de teste registrado; aguardando confirmação.",
  reserved:"Reserva de teste registrada; aguardando checkout."
};
export default function OrderStatus(){
  const [message,setMessage]=useState("Consultando pedido de teste…");
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    async function load(){
      try{
        const raw=sessionStorage.getItem("ct-last-order");
        if(!raw){setMessage("Nenhum pedido de teste localizado neste navegador.");return;}
        const res=await fetch("/api/pedido/status",{method:"POST",headers:{"Content-Type":"application/json"},body:raw,signal:controller.signal});
        if(!res.ok)throw new Error("Consulta indisponível");
        const data=await res.json();
        if(!controller.signal.aborted)setMessage(data.test_mode===true?(messages[data.status]??"Status de teste indisponível."):"Status indisponível.");
      }catch{if(!controller.signal.aborted)setMessage("Não foi possível consultar o pedido.");}
    }
    void load(); return()=>controller.abort();
  },[attempt]);
  return <div><p role="status" className="mt-4 text-sm text-slate-300">{message}</p><button type="button" className="mt-3 text-blue-400 underline" onClick={()=>setAttempt(n=>n+1)}>Atualizar status</button><Link href="/pedidos" className="ml-4 text-sm text-blue-400 underline">Meus pedidos</Link></div>;
}
