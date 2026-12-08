import Link from "next/link";
export default function Home() {
  return <main className="mx-auto max-w-6xl px-6 py-24"><p className="font-semibold text-blue-400">TECNOLOGIA E ACESSÓRIOS</p><h1 className="mt-4 max-w-3xl text-5xl font-bold tracking-tight">Energia para o seu dia.</h1><p className="mt-5 max-w-xl text-lg text-slate-300">Conheça o catálogo da Capital Tech Pro. Estamos preparando a loja e verificando os produtos antes de liberar vendas.</p><Link href="/produtos" className="mt-8 inline-block rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white">Ver catálogo</Link></main>;
}
