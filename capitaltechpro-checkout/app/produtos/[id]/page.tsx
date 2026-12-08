import {notFound} from "next/navigation";
import {getProductById,formatPrice} from "@/data/products";
import CheckoutButton from "@/components/CheckoutButton";
import {testCheckoutConfigured} from "@/lib/checkout";
import {databaseConfigured,inventory,type InventoryItem} from "@/lib/database";
export const dynamic="force-dynamic";
export default async function ProdutoPage({params}:{params:Promise<{id:string}>}){
 const {id}=await params;let item:InventoryItem|undefined;let online=false;
 if(databaseConfigured()){try{item=(await inventory()).find(p=>p.id===id);online=true;}catch{return <main className="px-6 py-16">Catálogo temporariamente indisponível.</main>;}}
 else{const p=getProductById(id);if(p)item={id:p.id,title:p.title,description:p.description,price_cents:Math.round(p.price*100),available:0};}
 if(!item)return notFound();
 return <main className="mx-auto max-w-3xl px-6 py-16"><h1 className="text-3xl font-bold">{item.title}</h1><p className="mt-4 text-slate-300">{item.description}</p><p className="mt-6 text-3xl font-bold text-blue-400">{formatPrice(item.price_cents/100)}</p><p className="mt-2 text-sm text-slate-400">Disponíveis para simulação: {item.available}. Vendas reais bloqueadas.</p><div className="mt-8 max-w-xs">{online&&item.available>0&&testCheckoutConfigured()?<CheckoutButton productId={item.id} available={item.available}/>:<p className="rounded-lg border border-slate-700 p-3 text-slate-300">Compra indisponível no momento.</p>}</div></main>;
}
