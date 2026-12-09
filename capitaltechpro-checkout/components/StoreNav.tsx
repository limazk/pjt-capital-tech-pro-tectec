"use client";
import Link from "next/link";
import {useCart} from "./CartProvider";
export default function StoreNav(){const {lines,ready}=useCart();return <nav aria-label="Navegação principal" className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-5"><Link href="/" className="text-xl font-bold tracking-tight">Capital Tech <span className="text-blue-400">Pro</span></Link><div className="flex flex-wrap items-center gap-x-5 gap-y-3 text-sm"><Link href="/produtos">Catálogo</Link><Link href="/pedidos">Meus pedidos</Link><Link className="rounded-full border border-slate-700 px-4 py-2" href="/carrinho">Carrinho {ready?lines.reduce((a,x)=>a+x.quantity,0):0}</Link></div></nav>;}
