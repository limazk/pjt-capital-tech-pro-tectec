import {NextResponse} from "next/server";
import {sources,campaigns,type Source,type Campaign,siteOrigin} from "@/lib/marketing";
import {validUuid} from "@/lib/order-input";
import {campaignEvent,databaseConfigured} from "@/lib/database";
export async function POST(req:Request){
 const origin=siteOrigin(process.env.NEXT_PUBLIC_SITE_URL);
 if(!origin||req.headers.get("origin")!==origin)return NextResponse.json({error:"Origem inválida."},{status:403});
 if(!databaseConfigured())return NextResponse.json({error:"Indisponível."},{status:503});
 try{const v=await req.json();
 if(!validUuid(v?.id)||!sources.includes(v.source as Source)||!campaigns.includes(v.campaign as Campaign)||!["visit","cart","forget"].includes(v.event))return NextResponse.json({error:"Dados inválidos."},{status:400});
 if(v.event!=="forget"&&process.env.CT_TEST_ANALYTICS_ENABLED!=="true")return NextResponse.json({error:"Métricas desativadas."},{status:503});
 return NextResponse.json({ok:await campaignEvent(v.id,v.source,v.campaign,v.event)},{headers:{"Cache-Control":"no-store"}});
 }catch{return NextResponse.json({error:"Indisponível."},{status:503});}
}
