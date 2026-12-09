import {requireAdmin} from "@/lib/admin-auth";
import Link from "next/link";
import AdminMarketing from "@/components/AdminMarketing";
export const dynamic="force-dynamic";
export const metadata={title:"Marketing | Capital Tech Pro",robots:{index:false,follow:false}};
export default async function Page(){if(!await requireAdmin())return <main className="mx-auto max-w-2xl p-8"><p>Acesso administrativo necessário.</p><Link href="/admin" className="text-blue-400 underline">Entrar</Link></main>;return <AdminMarketing/>;}
