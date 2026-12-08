import Link from "next/link";
export default function PendentePage() {
  return <main className="mx-auto max-w-xl px-6 py-24 text-center"><h1 className="text-3xl font-bold">Pagamento sem confirmação</h1><p className="mt-4 text-slate-300">Verifique o status no Mercado Pago. Esta versão não envia notificações automáticas.</p><Link className="mt-8 inline-block text-blue-400" href="/produtos">Voltar ao catálogo</Link></main>;
}
