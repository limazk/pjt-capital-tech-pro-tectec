import { testCheckoutConfigured } from "./checkout";
import { numericId,merchantOrderId,verifyPayment } from "./payment-validation";
export function reconciliationConfigured() {
  return testCheckoutConfigured() && process.env.MP_TEST_RECONCILIATION_ENABLED==="true" && Boolean(process.env.MP_WEBHOOK_SECRET) && Boolean(numericId(process.env.MP_TEST_COLLECTOR_ID));
}
async function providerGet(path:string):Promise<unknown> {
  if(!reconciliationConfigured()) throw new Error("Test reconciliation disabled");
  const res=await fetch(new URL(path,"https://api.mercadopago.com"),{headers:{Authorization:`Bearer ${process.env.MP_ACCESS_TOKEN}`},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000)});
  if(!res.ok) throw new Error("Provider unavailable");
  return await res.json();
}
export async function fetchVerifiedPayment(id:string) {
  if(numericId(id)!==id) throw new Error("Invalid payment ID");
  const payment=await providerGet(`/v1/payments/${id}`);
  const merchant=await providerGet(`/merchant_orders/${merchantOrderId(payment)}`);
  return verifyPayment(payment,merchant,id,process.env.MP_TEST_COLLECTOR_ID!);
}
