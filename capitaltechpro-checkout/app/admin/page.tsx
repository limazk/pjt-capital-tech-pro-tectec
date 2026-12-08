import AdminPanel from "@/components/AdminPanel";
import {requireAdmin} from "@/lib/admin-auth";
export const dynamic="force-dynamic";
export const metadata={title:"Administração | Capital Tech Pro",robots:{index:false,follow:false}};
export default async function AdminPage(){return <AdminPanel initialAuth={Boolean(await requireAdmin())}/>;}
