import Link from "next/link";
import {whatsappLink} from "@/lib/storefront";
export const dynamic="force-dynamic";
export default function Atendimento(){
 const url=whatsappLink(process.env.CT_WHATSAPP_NUMBER);
 return <main className="mx-auto max-w-2xl px-5 py-14"><h1 className="text-3xl font-bold">Atendimento</h1><p className="mt-4 text-slate-300">Estamos preparando a Capital Tech Pro. Tire dúvidas sobre produtos e disponibilidade quando o atendimento estiver configurado.</p>{url?<a className="mt-6 inline-block rounded-lg bg-emerald-700 px-5 py-3 font-semibold" href={url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Conversar no WhatsApp</a>:<p className="mt-6 rounded-xl border border-slate-700 p-4">Canal comercial ainda não configurado.</p>}<p className="mt-5 text-sm text-slate-400">Não envie senhas, códigos de acesso aos pedidos ou dados de cartão. Nenhuma compra real está habilitada.</p><Link className="mt-6 inline-block text-blue-400" href="/pedidos">Acompanhar pedido de teste</Link></main>;
}
