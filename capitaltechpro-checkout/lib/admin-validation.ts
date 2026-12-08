export const sections=["products","orders","payments","audit"] as const;
export type Section=typeof sections[number];
export type ProductInput={id:string;title:string;description:string;priceCents:number;costCents:number|null;stock:number;active:boolean;revision:number|null};
function int(v:unknown,min:number,max:number):v is number {return typeof v==="number"&&Number.isSafeInteger(v)&&v>=min&&v<=max;}
export function parseProduct(v:unknown):ProductInput|null{
 if(!v||typeof v!=="object")return null;
 const x=v as Record<string,unknown>;
 if(typeof x.id!=="string"||! /^[a-z0-9-]{1,80}$/.test(x.id)||typeof x.title!=="string"||!x.title.trim()||x.title.trim().length>200||
 typeof x.description!=="string"||x.description.length>2000||!int(x.priceCents,1,100000000)||
 (x.costCents!==null&&!int(x.costCents,0,100000000))||!int(x.stock,0,1000000)||typeof x.active!=="boolean"||
 (x.revision!==null&&!int(x.revision,0,Number.MAX_SAFE_INTEGER)))return null;
 return {id:x.id,title:x.title.trim(),description:x.description,priceCents:x.priceCents,costCents:x.costCents,stock:x.stock,active:x.active,revision:x.revision};
}
export function allowedAdmin(id:unknown,allowlist:string|undefined):id is string{
 return typeof id==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)&&Boolean(allowlist?.split(",").map(x=>x.trim().toLowerCase()).includes(id.toLowerCase()));
}
export function sameOrigin(origin:string|null,configured:string|undefined):boolean{
 try {if(!origin||!configured)return false;const url=new URL(configured);return url.protocol==="https:"&&!url.username&&!url.password&&url.pathname==="/"&&!url.search&&!url.hash&&origin===url.origin;}catch{return false;}
}
