import CatalogGrid from "@/components/CatalogGrid";
import {getCatalog} from "@/lib/storefront-server";
export const metadata={title:"Catálogo de tecnologia",description:"Explore acessórios e carregadores em homologação.",robots:{index:false,follow:false}};
export const dynamic="force-dynamic";
export default async function ProdutosPage(){
 try{const {items}=await getCatalog();return <main className="mx-auto max-w-6xl px-5 py-12"><p className="text-xs font-semibold tracking-widest text-blue-400">CAPITAL TECH PRO</p><h1 className="mt-2 text-4xl font-bold">Encontre sua tecnologia</h1><p className="mb-8 mt-3 text-slate-400">Catálogo em homologação. Nenhuma venda real está habilitada.</p><CatalogGrid items={items}/></main>;}
 catch{return <main className="mx-auto max-w-6xl px-5 py-12"><h1 className="text-3xl font-bold">Catálogo</h1><p>Temporariamente indisponível. Tente novamente mais tarde.</p></main>;}
}
