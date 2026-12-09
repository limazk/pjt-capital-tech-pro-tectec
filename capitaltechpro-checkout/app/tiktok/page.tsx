import type {Metadata} from "next";
import Link from "next/link";
import ProductVisual from "@/components/ProductVisual";
import {tiktokProfile} from "@/lib/marketing";
export const metadata:Metadata={title:"Capital Tech Pro | TikTok",description:"Conheça a Capital Tech Pro e o catálogo de acessórios em preparação.",robots:{index:false,follow:false}};
export const dynamic="force-dynamic";
export default function Page(){
 const profile=tiktokProfile(process.env.CT_TIKTOK_HANDLE);
 return <main className="mx-auto max-w-5xl px-5 py-12"><section className="grid items-center gap-8 md:grid-cols-2"><div><p className="text-xs font-semibold tracking-widest text-blue-400">CAPITAL TECH PRO • TIKTOK</p><h1 className="mt-4 text-5xl font-bold tracking-tight">Chegou pelo TikTok?</h1><p className="mt-5 text-lg text-slate-300">Explore nosso catálogo, veja os acessórios em preparação e acompanhe as próximas novidades.</p><div className="mt-6 flex flex-wrap gap-3"><Link href="/produtos?utm_source=tiktok&utm_campaign=bio" className="rounded-lg bg-blue-600 px-5 py-3 font-semibold">Ver catálogo</Link><Link href="/ofertas?utm_source=tiktok&utm_campaign=carregadores" className="rounded-lg border border-slate-700 px-5 py-3">Campanhas e cupons</Link></div>{profile&&<a className="mt-5 inline-block text-sm text-blue-400 underline" href={profile} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Perfil oficial configurado</a>}</div><ProductVisual id="carregador-le-407"/></section><p className="mt-8 rounded-lg border border-slate-800 p-4 text-sm text-amber-200">Loja em homologação. Vendas, entregas e promoções reais ainda não estão disponíveis.</p></main>;
}
