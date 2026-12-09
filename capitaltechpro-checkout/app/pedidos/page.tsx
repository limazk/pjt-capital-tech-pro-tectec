import OrderHistory from "@/components/OrderHistory";
export const metadata={title:"Meus pedidos | Capital Tech Pro",robots:{index:false,follow:false}};
export default function Page(){return <main className="mx-auto max-w-3xl px-5 py-12"><h1 className="text-3xl font-bold">Meus pedidos</h1><p className="mt-3 text-slate-400">Acompanhe o estado financeiro registrado pelo servidor. Nenhuma entrega real está habilitada.</p><OrderHistory/></main>;}
