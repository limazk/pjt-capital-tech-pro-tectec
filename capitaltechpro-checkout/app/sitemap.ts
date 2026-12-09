import type {MetadataRoute} from "next";
import {siteOrigin} from "@/lib/marketing";
import {getCatalog} from "@/lib/storefront-server";
export const dynamic="force-dynamic";
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
 const origin=siteOrigin(process.env.NEXT_PUBLIC_SITE_URL);if(!origin)return [];
 let ids:string[]=[];try{const c=await getCatalog();ids=c.online?c.items.map(p=>p.id):[];}catch{}
 // Candidate sitemap for later release. Robots and metadata still block indexing.
 return ["/","/produtos","/ofertas","/tiktok","/atendimento",...ids.map(id=>"/produtos/"+id)].map(path=>({url:origin+path}));
}
