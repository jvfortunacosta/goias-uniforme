import { AdminSidebar } from "@/components/AdminSidebar";
import { PageTransition } from "@/components/PageTransition";
import { getAdminSession } from "@/lib/auth";
import { primeiraSecaoPermitida } from "@/lib/adminAcesso";

export default async function PainelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getAdminSession();
  const homeHref = session
    ? primeiraSecaoPermitida(session.isMaster, session.permissoes)
    : "/admin/login";

  return (
    <div>
      <AdminSidebar
        isMaster={session?.isMaster ?? false}
        permissoes={session?.permissoes ?? []}
        homeHref={homeHref}
      />
      <div className="mx-auto max-w-7xl px-6 py-8">
        <PageTransition>{children}</PageTransition>
      </div>
    </div>
  );
}
