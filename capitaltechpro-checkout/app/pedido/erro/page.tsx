import Link from "next/link";
import OrderStatus from "@/components/OrderStatus";
export default function ErroPage() {
  return <main className="mx-auto max-w-xl px-6 py-24 text-center"><h1 className="text-3xl font-bold">Checkout não concluído</h1><p className="mt-4 text-slate-300">Consulte o status no Mercado Pago antes de repetir a operação. Esta página não confirma se houve cobrança.</p><OrderStatus/><Link className="mt-8 inline-block text-blue-400" href="/produtos">Voltar ao catálogo</Link></main>;
}
