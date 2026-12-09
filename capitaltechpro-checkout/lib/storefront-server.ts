import {databaseConfigured,inventory} from "./database";
import {products} from "@/data/products";
import {parseShippingRules,quoteShipping,type StoreProduct} from "./storefront";
export async function getCatalog():Promise<{items:StoreProduct[];online:boolean}>{
 if(!databaseConfigured())return {online:false,items:products.map(p=>({id:p.id,title:p.title,description:p.description,price_cents:Math.round(p.price*100),available:0,preview:true}))};
 return {online:true,items:await inventory()};
}
export function shippingQuote(method:unknown,cep:unknown){return quoteShipping(method,cep,parseShippingRules(process.env.CT_TEST_SHIPPING_RULES),process.env.CT_TEST_PICKUP_ENABLED==="true");}
