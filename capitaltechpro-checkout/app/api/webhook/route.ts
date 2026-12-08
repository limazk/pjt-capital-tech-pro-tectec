import { NextRequest,NextResponse } from "next/server";
import { validWebhookSignature } from "@/lib/checkout";
import { databaseConfigured,reconcilePayment } from "@/lib/database";
import { fetchVerifiedPayment,reconciliationConfigured } from "@/lib/payment-provider";
export const runtime="nodejs";
export const maxDuration=30;
export async function POST(req:NextRequest) {
  const secret=process.env.MP_WEBHOOK_SECRET;
  if(!secret || !reconciliationConfigured() || !databaseConfigured()) return NextResponse.json({error:"Conciliação de teste indisponível."},{status:503});
  const ids=req.nextUrl.searchParams.getAll("data.id");
  const id=ids.length===1?ids[0]:"";
  if(!validWebhookSignature(id,req.headers.get("x-request-id")??"",req.headers.get("x-signature")??"",secret)) return NextResponse.json({error:"Assinatura inválida."},{status:401});
  // No trust in notification body, return URL or customer supplied status.
  try {
    const payment=await fetchVerifiedPayment(id);
    const outcome=await reconcilePayment(payment);
    if(outcome==="not_attached") return NextResponse.json({error:"Vínculo ainda indisponível."},{status:503});
    if(["unknown_order","conflict","invalid"].includes(outcome)) return NextResponse.json({error:"Pagamento sem vínculo válido."},{status:409});
    if(!["stale","duplicate","review","review_amount","review_duplicate_payment","review_late","review_stock","dispute","refund","paid","already_debited","review_transition","recorded"].includes(outcome)) throw new Error("Unexpected database outcome");
    return NextResponse.json({received:true});
  } catch {
    // No 2xx before persistence; retries are idempotent.
    return NextResponse.json({error:"Falha na conciliação de teste."},{status:502});
  }
}
