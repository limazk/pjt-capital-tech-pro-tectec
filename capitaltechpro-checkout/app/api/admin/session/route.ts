import {adminJson,adminOrigin,loginAdmin,setAdminCookie,requireAdmin} from "@/lib/admin-auth";
export const runtime="nodejs";
export async function GET(){return await requireAdmin()?adminJson({authenticated:true}):adminJson({authenticated:false},401);}
export async function POST(req:Request){
 if(!adminOrigin(req))return adminJson({error:"Origem inválida."},403);
 try{
  const v=await req.json();
  if(typeof v?.email!=="string"||v.email.length>254||typeof v?.password!=="string"||v.password.length>1024||!v.password)return adminJson({error:"Credenciais inválidas."},400);
  const session=await loginAdmin(v.email,v.password);
  if(!session)return adminJson({error:"Acesso não autorizado."},401);
  return setAdminCookie(adminJson({ok:true}),session.token,session.maxAge);
 }catch{return adminJson({error:"Acesso indisponível."},503);}
}
export async function DELETE(req:Request){
 if(!adminOrigin(req))return adminJson({error:"Origem inválida."},403);
 return setAdminCookie(adminJson({ok:true}),"",0);
}
