import { CabecalhoPagina } from "@/components/AdminUi";
import { CallSheetLista, type ItemCallSheet } from "@/components/playbook/CallSheetLista";
import { lerBlocos, numerarJogadas } from "@/lib/callSheet";
import type { Modalidade } from "@/lib/playbook";
import { prisma } from "@/lib/prisma";
import { exigirPagina } from "@/lib/sessao";

export const dynamic = "force-dynamic";

const dia = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });

export default async function CallSheetsPage({ searchParams }: { searchParams: Promise<{ modalidade?: string }> }) {
  await exigirPagina("playbook");
  const { modalidade } = await searchParams;
  const linhas = await prisma.callSheet.findMany({ orderBy: { atualizadoEm: "desc" }, take: 200 });
  const itens: ItemCallSheet[] = linhas.map((c) => {
    const blocos = lerBlocos(c.blocos);
    return { id: c.id, nome: c.nome, modalidade: c.modalidade as Modalidade, blocos: blocos.length, jogadas: numerarJogadas(blocos).size, mudou: `mudou em ${dia.format(c.atualizadoEm)}` };
  });
  return (
    <div>
      <CabecalhoPagina titulo="Call sheets" voltar={{ href: "/admin/playbook", rotulo: "Playbook" }}>
        A folha de chamadas do jogo, dividida do seu jeito. Copie a do último jogo e só ajuste.
      </CabecalhoPagina>
      <CallSheetLista itens={itens} url="/api/admin/playbook/call-sheets" base="/admin/playbook/call-sheets" modalidadeInicial={modalidade === "flag" ? "flag" : "fullpad"} />
    </div>
  );
}
