import { AdminSidebar } from "@/components/AdminSidebar";
import { PageTransition } from "@/components/PageTransition";
import { getAdminSession } from "@/lib/auth";

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const session = await getAdminSession();

  return (
    <div className="min-[900px]:pl-64 print:pl-0">
      <AdminSidebar
        isMaster={session?.isMaster ?? false}
        permissoes={session?.permissoes ?? []}
        nome={session?.nome ?? ""}
      />
      <main id="conteudo" tabIndex={-1} className="mx-auto max-w-7xl px-4 py-8 focus:outline-none sm:px-6">
        <PageTransition>{children}</PageTransition>
      </main>
    </div>
  );
}
