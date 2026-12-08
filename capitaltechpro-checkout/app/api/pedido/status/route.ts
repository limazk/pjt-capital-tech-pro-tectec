import { NextRequest, NextResponse } from "next/server";
import { databaseConfigured, orderStatus } from "@/lib/database";
import { validUuid } from "@/lib/order-input";
export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  if (!databaseConfigured()) return NextResponse.json({error:"Banco indisponível."},{status:503});
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({error:"JSON inválido."},{status:400}); }
  if (!body || typeof body !== "object" || !("orderId" in body) || !("requestId" in body) || !validUuid(body.orderId) || !validUuid(body.requestId)) return NextResponse.json({error:"Identificadores inválidos."},{status:400});
  try {
    const order = await orderStatus(body.orderId,body.requestId);
    return order ? NextResponse.json(order,{headers:{"Cache-Control":"no-store"}}) : NextResponse.json({error:"Pedido não encontrado."},{status:404});
  } catch { return NextResponse.json({error:"Não foi possível consultar o pedido."},{status:502}); }
}
