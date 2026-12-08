export const paymentStatuses = ["approved","pending","in_process","authorized","rejected","cancelled","refunded","charged_back","in_mediation"] as const;
export type PaymentStatus = typeof paymentStatuses[number];
export type VerifiedPayment = {paymentId:string;orderId:string;preferenceId:string;collectorId:string;status:PaymentStatus;amountCents:number;refundedCents:number;currency:string;updatedAt:string;liveMode:false};
export function numericId(value:unknown):string|null {
  if(typeof value==="number" && !Number.isSafeInteger(value)) return null;
  if(typeof value!=="number" && typeof value!=="string") return null;
  const id=String(value); return /^[1-9][0-9]{0,31}$/.test(id)?id:null;
}
export function cents(value:unknown):number|null {
  if(typeof value!=="number" || !Number.isFinite(value) || value<0) return null;
  const result=Math.round(value*100);
  return Number.isSafeInteger(result) && Math.abs(value*100-result)<1e-6 ? result:null;
}
function object(value:unknown):Record<string,unknown> {
  if(!value || typeof value!=="object" || Array.isArray(value)) throw new Error("Invalid provider record");
  return value as Record<string,unknown>;
}
export function merchantOrderId(payment:unknown):string {
  const id=numericId(object(object(payment).order).id);
  if(!id) throw new Error("Missing merchant order");
  return id;
}
export function verifyPayment(payment:unknown,merchant:unknown,expectedId:string,expectedCollector:string):VerifiedPayment {
  const p=object(payment), m=object(merchant), id=numericId(p.id), collector=numericId(p.collector_id);
  const orderId=p.external_reference;
  const amount=cents(p.transaction_amount), refund=cents(p.transaction_amount_refunded);
  const updated=p.date_last_updated;
  const status=p.status;
  if(id!==expectedId || !collector || collector!==expectedCollector || p.live_mode!==false ||
    typeof orderId!=="string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId) ||
    m.external_reference!==orderId || numericId(m.id)!==merchantOrderId(payment) ||
    numericId(object(m.collector).id)!==collector || typeof m.preference_id!=="string" || !m.preference_id || m.preference_id.length>200 ||
    !Array.isArray(m.payments) || !m.payments.some(x=>numericId(object(x).id)===id) ||
    typeof status!=="string" || !paymentStatuses.includes(status as PaymentStatus) ||
    amount===null || amount<=0 || refund===null || refund>amount ||
    typeof p.currency_id!=="string" || !/^[A-Z]{3}$/.test(p.currency_id) ||
    typeof updated!=="string" || !Number.isFinite(Date.parse(updated))) throw new Error("Provider verification failed");
  return {paymentId:id,orderId,preferenceId:m.preference_id,collectorId:collector,status:status as PaymentStatus,amountCents:amount,refundedCents:refund,currency:p.currency_id,updatedAt:updated,liveMode:false};
}
