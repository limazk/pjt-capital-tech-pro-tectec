"use client";
import {useEffect,useState} from "react";
import {usePathname} from "next/navigation";
import {acceptMetrics,declineMetrics,marketingChoice} from "@/lib/marketing-client";
export default function MarketingConsent({enabled}:{enabled:boolean}){
 const path=usePathname();const [choice,setChoice]=useState<string|null>("loading"),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 useEffect(()=>setChoice(marketingChoice()),[]);
 async function select(accept:boolean){setBusy(true);setMessage("");try{if(accept)await acceptMetrics();else await declineMetrics();setChoice(accept?"yes":"no");}catch{setChoice(marketingChoice());setMessage(accept?"Não foi possível ativar métricas. Nenhuma escolha positiva registrada.":"Métricas locais desativadas; tente novamente para excluir o registro no servidor.");}finally{setBusy(false);}}
 if(path.startsWith("/admin")||choice==="loading"||(!enabled&&choice!=="yes"&&!message))return null;
 return <section aria-label="Preferências de métricas" className="mx-auto max-w-6xl px-5 pb-6 text-xs text-slate-400">{choice===null&&enabled?<div className="rounded-xl border border-slate-700 p-4"><p>Você pode permitir métricas internas de demonstração para medirmos visitas, carrinhos e pedidos. Não usamos Pixel do TikTok nem enviamos dados para anúncios. Recusar não afeta a compra.</p><div className="mt-3 flex gap-3"><button className="rounded border border-slate-600 px-3 py-2" disabled={busy} onClick={()=>void select(true)}>Permitir métricas</button><button className="rounded border border-slate-600 px-3 py-2" disabled={busy} onClick={()=>void select(false)}>Recusar</button></div></div>:<div className="flex flex-wrap gap-3"><span>Métricas opcionais: {choice==="yes"?"ativadas":"desativadas"}.</span>{enabled&&choice==="no"&&<button disabled={busy} className="underline" onClick={()=>void select(true)}>Permitir</button>}<button disabled={busy} className="underline" onClick={()=>void select(false)}>Desativar e excluir registro da sessão</button></div>}{message&&<p role="alert" className="mt-2">{message}</p>}</section>;
}
