import {cookies} from "next/headers";
import {NextResponse} from "next/server";
import {allowedAdmin,sameOrigin} from "./admin-validation";
export const adminCookie="__Host-ct-admin";
export function adminConfigured(){
 return process.env.CT_ADMIN_ENABLED==="true"&&Boolean(process.env.CT_ADMIN_USER_IDS&&process.env.SUPABASE_URL&&process.env.SUPABASE_AUTH_PUBLIC_KEY&&sameOrigin(new URL(process.env.NEXT_PUBLIC_SITE_URL??"http://localhost").origin,process.env.NEXT_PUBLIC_SITE_URL));
}
async function authFetch(path:string,token?:string,body?:unknown){
 const root=new URL(process.env.SUPABASE_URL??"");
 const key=process.env.SUPABASE_AUTH_PUBLIC_KEY;
 if(root.protocol!=="https:"||root.username||root.password||root.pathname!=="/"||root.search||root.hash||!key||key.startsWith("sb_secret_"))throw new Error("Auth unavailable");
 return fetch(new URL("/auth/v1/"+path,root),{method:body===undefined?"GET":"POST",headers:{apikey:key,"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
}
async function verifiedUser(token:string):Promise<string|null>{
 if(!token||token.length>3500)return null;
 const res=await authFetch("user",token); if(!res.ok)return null;
 const user=await res.json();
 return user.is_anonymous!==true&&allowedAdmin(user.id,process.env.CT_ADMIN_USER_IDS)?user.id:null;
}
export async function requireAdmin():Promise<string|null>{
 try {if(!adminConfigured())return null;return await verifiedUser((await cookies()).get(adminCookie)?.value??"");}catch{return null;}
}
export async function loginAdmin(email:string,password:string){
 if(!adminConfigured())return null;
 const res=await authFetch("token?grant_type=password",undefined,{email,password});
 if(!res.ok)return null;
 const data=await res.json();
 if(typeof data.access_token!=="string"||!await verifiedUser(data.access_token)||typeof data.expires_in!=="number"||!Number.isFinite(data.expires_in)||data.expires_in<=0)return null;
 return {token:data.access_token,maxAge:Math.min(900,Math.floor(data.expires_in))};
}
export function adminJson(data:unknown,status=200){return NextResponse.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});}
export function adminOrigin(req:Request){return sameOrigin(req.headers.get("origin"),process.env.NEXT_PUBLIC_SITE_URL);}
export function setAdminCookie(res:NextResponse,token:string,maxAge:number){res.cookies.set(adminCookie,token,{httpOnly:true,secure:true,sameSite:"strict",path:"/",maxAge});return res;}
