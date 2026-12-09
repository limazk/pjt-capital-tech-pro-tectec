"use client";
import {attribution,type Source,type Campaign} from "./marketing";
type ConsentSession={id:string;source:Source;campaign:Campaign};
const key="ct-metrics-session",choice="ct-metrics-choice";
export function marketingChoice(){try{return sessionStorage.getItem(choice);}catch{return null;}}
function session():ConsentSession|null{try{if(marketingChoice()!=="yes")return null;return JSON.parse(sessionStorage.getItem(key)??"null");}catch{return null;}}
export function marketingSession(){return session()?.id??null;}
async function send(s:ConsentSession,event:"visit"|"cart"|"forget"){
 const r=await fetch("/api/metricas",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...s,event}),cache:"no-store"});
 if(!r.ok)throw Error("Métricas indisponíveis");
}
export async function acceptMetrics(){
 const pending=sessionStorage.getItem(key);
 if(pending){await send(JSON.parse(pending),"forget");sessionStorage.removeItem(key);}
 const s={id:crypto.randomUUID(),...attribution(location.search,location.pathname)};
 // Persist the recovery key before sending any event; do not activate until confirmed.
 sessionStorage.setItem(choice,"no");sessionStorage.setItem(key,JSON.stringify(s));
 await send(s,"visit");sessionStorage.setItem(choice,"yes");
}
export async function declineMetrics(){
 let s:ConsentSession|null=null;try{s=JSON.parse(sessionStorage.getItem(key)??"null");sessionStorage.setItem(choice,"no");}catch{return;}
 if(s)await send(s,"forget");sessionStorage.removeItem(key);
}
export function trackCart(){const s=session();if(s)void send(s,"cart").catch(()=>{});}
