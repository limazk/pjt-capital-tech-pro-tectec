import {adminJson,requireAdmin,adminOrigin} from "@/lib/admin-auth";
import {marketingReport,adminCoupons,adminCoupon} from "@/lib/database";
import {couponCode} from "@/lib/marketing";
import {validSku} from "@/lib/storefront";
export async function GET(){if(!await requireAdmin())return adminJson({error:"Acesso não autorizado."},401);try{return adminJson({report:await marketingReport(),coupons:await adminCoupons()});}catch{return adminJson({error:"Marketing indisponível."},503);}}
export async function POST(req:Request){
 if(!adminOrigin(req))return adminJson({error:"Origem inválida."},403);
 const actor=await requireAdmin();if(!actor)return adminJson({error:"Acesso não autorizado."},401);
 try{const v=await req.json(),code=couponCode(v?.code);
 if(!code||typeof v.pause!=="boolean"||(!v.pause&&(!Number.isSafeInteger(v.percent)||v.percent<1||v.percent>90||!Number.isSafeInteger(v.days)||v.days<1||v.days>90||!Number.isSafeInteger(v.max)||v.max<1||v.max>100000||typeof v.active!=="boolean"||(v.product!==null&&!validSku(v.product)))))return adminJson({error:"Dados inválidos."},400);
 const result=await adminCoupon(actor,{code,percent:v.pause?1:v.percent,product:v.pause?null:v.product,days:v.pause?1:v.days,max:v.pause?1:v.max,active:v.pause?false:v.active,pause:v.pause});
 return result==="ok"?adminJson({ok:true}):adminJson({error:"Cupom não criado ou alterado: "+result},409);
 }catch{return adminJson({error:"Operação indisponível."},503);}
}
