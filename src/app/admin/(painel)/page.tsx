import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { primeiraSecaoPermitida } from "@/lib/adminAcesso";

export default async function AdminIndexPage() {
  const session = await getAdminSession();
  redirect(
    session ? primeiraSecaoPermitida(session.isMaster, session.permissoes) : "/admin/login"
  );
}
