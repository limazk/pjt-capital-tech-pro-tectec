import {NextResponse} from "next/server";
import {couponCode} from "@/lib/marketing";
import {validSku} from "@/lib/storefront";
import {couponQuote,databaseConfigured} from "@/lib/database";
export async function POST(req:Request){
 if(!databaseConfigured())return NextResponse.json({error:"Cupons de teste indisponíveis."},{status:503});
 try{const v=await req.json(),code=couponCode(v?.code);
 if(!code||!validSku(v?.id)||!Number.isSafeInteger(v?.price)||v.price<1||v.price>100000000)return NextResponse.json({error:"Cupom inválido."},{status:400});
 const q=await couponQuote(code,v.id,v.price);return q?NextResponse.json(q,{headers:{"Cache-Control":"no-store"}}):NextResponse.json({error:"Cupom indisponível para este produto."},{status:422});
 }catch{return NextResponse.json({error:"Não foi possível consultar o cupom."},{status:503});}
}
