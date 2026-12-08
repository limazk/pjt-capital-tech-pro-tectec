import Link from "next/link";
export default function SucessoPage() {
  return <main className="mx-auto max-w-xl px-6 py-24 text-center"><h1 className="text-3xl font-bold">Retorno do checkout</h1><p className="mt-4 text-slate-300">Esta página não confirma pagamento. A confirmação depende da validação pelo servidor, ainda indisponível nesta versão.</p><Link className="mt-8 inline-block text-blue-400" href="/produtos">Voltar ao catálogo</Link></main>;
}
