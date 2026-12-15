import { AdminSidebar } from "@/components/AdminSidebar";
import { PageTransition } from "@/components/PageTransition";
import { getAdminSession } from "@/lib/auth";
import { secoesPermitidas } from "@/lib/adminAcesso";
import { carregarPendencias } from "@/lib/pendencias";

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const session = await getAdminSession();
  const pendencias = await carregarPendencias(
    secoesPermitidas(session?.isMaster ?? false, session?.permissoes ?? []).join(",")
  );

  return (
    <div className="min-[900px]:pl-60 print:pl-0">
      <AdminSidebar
        isMaster={session?.isMaster ?? false}
        permissoes={session?.permissoes ?? []}
        nome={session?.nome ?? ""}
        contadores={{
          mensalidades: pendencias.mensalidades.atletas,
          pedidos: pendencias.pedidos.total,
          seletiva: pendencias.seletiva,
        }}
      />
      <main
        id="conteudo"
        tabIndex={-1}
        className="mx-auto max-w-[72rem] px-4 pb-28 pt-6 focus:outline-none sm:px-8 min-[900px]:pb-12 min-[900px]:pt-8"
      >
        <PageTransition>{children}</PageTransition>
      </main>
    </div>
  );
}
