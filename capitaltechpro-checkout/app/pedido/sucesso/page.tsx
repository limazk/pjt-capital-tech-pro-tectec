import Link from "next/link";
import OrderStatus from "@/components/OrderStatus";
export default function SucessoPage() { return <main className="mx-auto max-w-xl px-6 py-24 text-center"><h1 className="text-3xl font-bold">Retorno do checkout</h1><p className="mt-4 text-slate-300">O retorno do gateway não comprova pagamento. Consulte abaixo o status de teste registrado pelo servidor.</p><OrderStatus/><Link className="mt-8 inline-block text-blue-400" href="/produtos">Voltar ao catálogo</Link></main>; }
