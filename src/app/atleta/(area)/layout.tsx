import { Suspense } from "react";
import { MenuAtleta } from "@/components/atleta/MenuAtleta";
import { FaixaInstalarApp } from "@/components/InstalarApp";
import { getAcessos } from "@/lib/sessaoAtleta";

export const dynamic = "force-dynamic";

// Só monta o menu. Quem barra o acesso é cada página, com exigirAtleta.
export default async function AreaLayout({ children }: { children: React.ReactNode }) {
  const acessos = await getAcessos();
  return (
    <>
      <Suspense>
        <MenuAtleta atletas={acessos.map((a) => ({ id: a.atleta.id, nome: a.atleta.nome }))} />
      </Suspense>
      <main className="mx-auto max-w-3xl px-4 pb-28 pt-6 sm:pb-16">
        <FaixaInstalarApp />
        {children}
      </main>
    </>
  );
}
