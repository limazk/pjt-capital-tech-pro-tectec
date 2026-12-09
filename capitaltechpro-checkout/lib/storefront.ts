export type CartLine={id:string;quantity:number};
export type StoreProduct={id:string;title:string;description?:string;price_cents:number;available:number;preview?:boolean};
export function validSku(v:unknown):v is string{return typeof v==="string"&&/^[a-z0-9-]{1,80}$/.test(v);}
export function parseCart(v:unknown):CartLine[]{
 if(!Array.isArray(v))return [];const out:CartLine[]=[];
 for(const x of v.slice(0,20))if(x&&validSku(x.id)&&Number.isSafeInteger(x.quantity)&&x.quantity>=1&&x.quantity<=20&&!out.some(p=>p.id===x.id))out.push({id:x.id,quantity:x.quantity});
 return out;
}
export function addLine(cart:CartLine[],id:string,q:number,available:number):CartLine[]{
 if(!validSku(id)||!Number.isSafeInteger(q)||q<1||!Number.isSafeInteger(available)||available<1)return cart;
 const cap=Math.min(20,available);
 return cart.some(x=>x.id===id)?cart.map(x=>x.id===id?{...x,quantity:Math.min(cap,x.quantity+q)}:x):cart.length>=20?cart:[...cart,{id,quantity:Math.min(q,cap)}];
}
export function normalizeCep(v:unknown):string|null{return typeof v==="string"&&/^\d{5}-?\d{3}$/.test(v.trim())?v.trim().replace("-",""):null;}
export type ShippingRule={prefix:string;costCents:number;minDays:number;maxDays:number};
export type ShippingQuote={method:"delivery"|"pickup";costCents:number;zone:string|null;minDays:number|null;maxDays:number|null};
export function parseShippingRules(raw:string|undefined):ShippingRule[]{
 if(!raw)return [];try{const v=JSON.parse(raw);if(!Array.isArray(v)||v.length>100)return [];const rules:ShippingRule[]=[];
 for(const r of v){if(!r||typeof r.prefix!=="string"||!/^\d{1,8}$/.test(r.prefix)||rules.some(x=>x.prefix===r.prefix)||!Number.isSafeInteger(r.costCents)||r.costCents<0||r.costCents>1000000||!Number.isSafeInteger(r.minDays)||!Number.isSafeInteger(r.maxDays)||r.minDays<0||r.maxDays<r.minDays||r.maxDays>90)return [];rules.push({prefix:r.prefix,costCents:r.costCents,minDays:r.minDays,maxDays:r.maxDays});}
 return rules.sort((a,b)=>b.prefix.length-a.prefix.length);}catch{return [];}
}
export function quoteShipping(method:unknown,cep:unknown,rules:ShippingRule[],pickup:boolean):ShippingQuote|null{
 if(method==="pickup")return pickup?{method:"pickup",costCents:0,zone:null,minDays:null,maxDays:null}:null;
 if(method!=="delivery")return null;const c=normalizeCep(cep);const r=c?rules.find(x=>c.startsWith(x.prefix)):undefined;
 return r?{method:"delivery",costCents:r.costCents,zone:r.prefix,minDays:r.minDays,maxDays:r.maxDays}:null;
}
export function whatsappLink(n:string|undefined){return n&&/^55[1-9]\d{9,10}$/.test(n)?`https://wa.me/${n}?text=${encodeURIComponent("Olá! Gostaria de informações sobre a Capital Tech Pro.")}`:null;}
export function money(c:number){return new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(c/100);}
