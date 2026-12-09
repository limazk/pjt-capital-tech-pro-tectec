import {NextResponse} from "next/server";
import {shippingQuote} from "@/lib/storefront-server";
export async function POST(req:Request){let v;try{v=await req.json();}catch{return NextResponse.json({error:"Dados inválidos."},{status:400});}
 const quote=shippingQuote(v?.method,v?.cep);return quote?NextResponse.json({quote,testMode:true},{headers:{"Cache-Control":"no-store"}}):NextResponse.json({error:"Modalidade ou CEP sem tarifa de teste configurada."},{status:422});}
