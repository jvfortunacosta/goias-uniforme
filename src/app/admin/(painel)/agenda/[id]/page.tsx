import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { JogoAdminForm } from "@/components/JogoAdminForm";
import { toDatetimeLocalValue } from "@/lib/format";
import { CabecalhoPagina } from "@/components/AdminUi";
import { hojeEmBrasilia } from "@/lib/mensalidades";
import { exigirPagina } from "@/lib/sessao";
import { temporadasDaAgenda } from "@/lib/temporadas";

export const dynamic = "force-dynamic";

export default async function EditarJogoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await exigirPagina("agenda");
  const { id } = await params;
  const jogo = await prisma.jogo.findUnique({ where: { id } });

  if (!jogo) notFound();

  return (
    <div>
      <CabecalhoPagina titulo="Editar jogo" voltar={{ href: "/admin/agenda", rotulo: "Agenda" }} />
      <JogoAdminForm
        temporadas={temporadasDaAgenda(hojeEmBrasilia(), [jogo.temporada])}
        temporadaAtual={jogo.temporada}
        jogoInicial={{
          id: jogo.id,
          temporada: jogo.temporada,
          adversario: jogo.adversario,
          dataHora: toDatetimeLocalValue(jogo.dataHora),
          local: jogo.local,
          mandante: jogo.mandante,
          golsPro: jogo.golsPro,
          golsContra: jogo.golsContra,
          ativo: jogo.ativo,
        }}
      />
    </div>
  );
}
