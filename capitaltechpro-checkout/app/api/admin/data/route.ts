import {adminJson,requireAdmin,adminOrigin} from "@/lib/admin-auth";
import {adminSnapshot,adminProduct,adminNote} from "@/lib/database";
import {sections,parseProduct,type Section} from "@/lib/admin-validation";
import {validUuid} from "@/lib/order-input";
export const runtime="nodejs";
export async function GET(req:Request){
 if(!await requireAdmin())return adminJson({error:"Acesso não autorizado."},401);
 const q=new URL(req.url).searchParams;
 const section=q.get("section")??"products",offset=Number(q.get("offset")??0),search=q.get("search")??"",status=q.get("status")??"";
 if(!sections.includes(section as Section)||!Number.isSafeInteger(offset)||offset<0||offset>100000||search.length>100||status.length>32)return adminJson({error:"Consulta inválida."},400);
 try{return adminJson(await adminSnapshot(section,offset,search,status));}catch{return adminJson({error:"Banco administrativo indisponível."},503);}
}
export async function POST(req:Request){
 if(!adminOrigin(req))return adminJson({error:"Origem inválida."},403);
 const actor=await requireAdmin();if(!actor)return adminJson({error:"Acesso não autorizado."},401);
 let v;try{v=await req.json();}catch{return adminJson({error:"JSON inválido."},400);}
 try{
  let result:string;
  if(v?.action==="product"){
   const product=parseProduct(v.product);if(!product)return adminJson({error:"Dados de produto inválidos."},400);
   result=await adminProduct(actor,product);
  }else if(v?.action==="note"){
   if(!validUuid(v.orderId)||typeof v.note!=="string"||!v.note.trim()||v.note.trim().length>1000)return adminJson({error:"Nota inválida."},400);
   result=await adminNote(actor,v.orderId,v.note);
  }else return adminJson({error:"Operação inválida."},400);
  if(result==="ok")return adminJson({ok:true});
  return adminJson({error:result==="reserved"?"Estoque inferior às reservas ativas.":result==="conflict"?"Registro alterado. Atualize antes de editar.":result==="missing"?"Pedido não encontrado.":"Operação rejeitada."},result==="missing"?404:409);
 }catch{return adminJson({error:"Falha ao gravar alteração."},503);}
}
