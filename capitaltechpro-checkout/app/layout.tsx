import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = { title: "Capital Tech Pro", description: "Acessórios e tecnologia em Brasília. Catálogo em preparação." };
export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="pt-BR"><body><header className="border-b border-slate-800"><nav className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-5"><Link href="/" className="text-xl font-bold">Capital Tech <span className="text-blue-400">Pro</span></Link><Link href="/produtos">Produtos</Link></nav></header>{children}<footer className="mx-auto max-w-6xl border-t border-slate-800 px-6 py-6 text-sm text-slate-400">Capital Tech Pro · Catálogo em preparação · Brasília, DF</footer></body></html>;
}
