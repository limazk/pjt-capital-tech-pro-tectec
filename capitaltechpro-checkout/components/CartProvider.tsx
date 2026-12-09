"use client";
import {createContext,useContext,useEffect,useState,type ReactNode} from "react";
import {addLine,parseCart,type CartLine} from "@/lib/storefront";
const key="ct-cart-v1";
type Ctx={lines:CartLine[];ready:boolean;add:(id:string,q:number,a:number)=>void;setQuantity:(id:string,q:number)=>void;remove:(id:string)=>void};
const CartContext=createContext<Ctx|null>(null);
export function CartProvider({children}:{children:ReactNode}){
 const [lines,setLines]=useState<CartLine[]>([]),[ready,setReady]=useState(false);
 useEffect(()=>{try{setLines(parseCart(JSON.parse(localStorage.getItem(key)??"[]")));}catch{}setReady(true);},[]);
 useEffect(()=>{if(ready){try{localStorage.setItem(key,JSON.stringify(lines));}catch{}}},[lines,ready]);
 return <CartContext.Provider value={{lines,ready,add:(id,q,a)=>setLines(v=>addLine(v,id,q,a)),setQuantity:(id,q)=>{if(Number.isInteger(q)&&q>=1&&q<=20)setLines(v=>v.map(x=>x.id===id?{...x,quantity:q}:x));},remove:id=>setLines(v=>v.filter(x=>x.id!==id))}}>{children}</CartContext.Provider>;
}
export function useCart(){const ctx=useContext(CartContext);if(!ctx)throw Error("CartProvider required");return ctx;}
