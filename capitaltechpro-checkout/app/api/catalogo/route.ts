import {NextResponse} from "next/server";
import {getCatalog} from "@/lib/storefront-server";
import {testCheckoutConfigured} from "@/lib/checkout";
export const dynamic="force-dynamic";
export async function GET(){try{const c=await getCatalog();return NextResponse.json({...c,checkoutEnabled:c.online&&testCheckoutConfigured()},{headers:{"Cache-Control":"no-store"}});}catch{return NextResponse.json({error:"Catálogo indisponível."},{status:503});}}
