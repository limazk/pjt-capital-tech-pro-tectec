import type {Metadata} from "next";
import type {ReactNode} from "react";
import Link from "next/link";
import {CartProvider} from "@/components/CartProvider";
import StoreNav from "@/components/StoreNav";
import {whatsappLink} from "@/lib/storefront";
import MarketingConsent from "@/components/MarketingConsent";
import {siteOrigin} from "@/lib/marketing";
import "./globals.css";
export const metadata:Metadata={title:{default:"Capital Tech Pro",template:"%s | Capital Tech Pro"},description:"Acessórios e tecnologia em Brasília. Catálogo em preparação.",robots:{index:false,follow:false},openGraph:{title:"Capital Tech Pro",description:"Catálogo de tecnologia em homologação.",type:"website"},...(siteOrigin(process.env.NEXT_PUBLIC_SITE_URL)?{metadataBase:new URL(siteOrigin(process.env.NEXT_PUBLIC_SITE_URL)!)}:{})};
export default function RootLayout({children}:{children:ReactNode}){
 const contact=whatsappLink(process.env.CT_WHATSAPP_NUMBER);
 return <html lang="pt-BR"><body><CartProvider><div className="bg-slate-900 px-4 py-2 text-center text-xs text-amber-200">Ambiente de demonstração • Vendas reais bloqueadas</div><header className="border-b border-slate-800"><StoreNav/></header>{children}<footer className="mx-auto mt-8 flex max-w-6xl flex-wrap justify-between gap-4 border-t border-slate-800 px-5 py-8 text-sm text-slate-400"><div>Capital Tech Pro · Brasília, DF<br/>Catálogo em preparação</div><div className="flex flex-wrap gap-4"><Link href="/ofertas">Campanhas</Link><Link href="/tiktok">TikTok</Link><Link href="/atendimento">Atendimento</Link><Link href="/pedidos">Acompanhar pedidos</Link>{contact&&<a href={contact} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">WhatsApp</a>}</div></footer><MarketingConsent enabled={process.env.CT_TEST_ANALYTICS_ENABLED==="true"}/></CartProvider></body></html>;
}
