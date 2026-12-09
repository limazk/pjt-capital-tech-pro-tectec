export type OrderCredential={orderId:string;requestId:string};
export type CheckoutAttempt={requestId:string;fingerprint:string;startedAt:number};
const orderKey="ct-orders-v1",attemptKey="ct-attempt-v1";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function parseCredentials(v:unknown):OrderCredential|null{
 if(!v||typeof v!=="object")return null;const x=v as Record<string,unknown>;
 return typeof x.orderId==="string"&&uuid.test(x.orderId)&&typeof x.requestId==="string"&&uuid.test(x.requestId)?{orderId:x.orderId,requestId:x.requestId}:null;
}
export function readOrders(storage:Storage):OrderCredential[]{
 try{const raw:unknown=JSON.parse(storage.getItem(orderKey)??"[]");const out=Array.isArray(raw)?raw.slice(0,20).map(parseCredentials).filter((x):x is OrderCredential=>x!==null):[];
 const last=parseCredentials(JSON.parse(storage.getItem("ct-last-order")??"null"));return last?[last,...out.filter(x=>x.orderId!==last.orderId)].slice(0,20):out;}catch{return [];}
}
export function saveOrder(storage:Storage,value:OrderCredential){
 const orders=readOrders(storage);storage.setItem(orderKey,JSON.stringify([value,...orders.filter(x=>x.orderId!==value.orderId)].slice(0,20)));storage.setItem("ct-last-order",JSON.stringify(value));
}
export function readAttempt(storage:Storage):CheckoutAttempt|null{
 try{const x=JSON.parse(storage.getItem(attemptKey)??"null");if(x&&typeof x.requestId==="string"&&uuid.test(x.requestId)&&typeof x.fingerprint==="string"&&Number.isFinite(x.startedAt))return x;}catch{}return null;
}
export function saveAttempt(storage:Storage,value:CheckoutAttempt){storage.setItem(attemptKey,JSON.stringify(value));}
export function clearAttempt(storage:Storage){storage.removeItem(attemptKey);}
