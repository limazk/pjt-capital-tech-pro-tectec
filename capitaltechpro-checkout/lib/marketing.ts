export const sources=["tiktok","instagram","direct","other"] as const;
export const campaigns=["bio","carregadores","catalogo","none"] as const;
export type Source=typeof sources[number];export type Campaign=typeof campaigns[number];
export type CouponQuote={code:string;percentOff:number;discountUnitCents:number};
export function couponCode(v:unknown):string|null{if(typeof v!=="string")return null;const c=v.trim().toUpperCase();return /^[A-Z0-9-]{3,24}$/.test(c)?c:null;}
export function attribution(search:string,path:string):{source:Source;campaign:Campaign}{
 const q=new URLSearchParams(search),s=q.get("utm_source")?.toLowerCase(),c=q.get("utm_campaign")?.toLowerCase();
 return {source:s==="tiktok"||s==="instagram"?s:s?"other":path==="/tiktok"?"tiktok":"direct",campaign:c==="bio"||c==="carregadores"||c==="catalogo"?c:path==="/tiktok"?"bio":"none"};
}
export function tiktokProfile(v:string|undefined){return v&&/^[a-zA-Z0-9_.]{2,24}$/.test(v)?`https://www.tiktok.com/@${v}`:null;}
export function siteOrigin(v:string|undefined){try{const u=new URL(v??"");return u.protocol==="https:"&&!u.username&&!u.password&&u.pathname==="/"&&!u.search&&!u.hash?u.origin:null;}catch{return null;}}
export function discountedTotal(price:number,qty:number,discount:number,shipping:number){return (price-discount)*qty+shipping;}
