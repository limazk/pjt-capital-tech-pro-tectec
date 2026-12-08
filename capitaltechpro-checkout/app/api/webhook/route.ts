import { NextRequest, NextResponse } from "next/server";
import { validWebhookSignature } from "@/lib/checkout";
export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  const secret = process.env.MP_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook não configurado." }, { status: 503 });
  const id = req.nextUrl.searchParams.get("data.id") ?? "";
  if (!validWebhookSignature(id, req.headers.get("x-request-id") ?? "", req.headers.get("x-signature") ?? "", secret)) {
    return NextResponse.json({ error: "Assinatura inválida." }, { status: 401 });
  }
  // Não confirmar processamento antes de existir armazenamento transacional.
  return NextResponse.json({ error: "Processamento persistente ainda indisponível." }, { status: 503 });
}
