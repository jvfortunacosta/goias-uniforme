import { notFound } from "next/navigation";
import { CabecalhoPagina } from "@/components/AdminUi";
import { CallSheetEditor } from "@/components/playbook/CallSheetEditor";
import type { JogadaParaPdf } from "@/components/playbook/PlaybookPdf";
import { lerBlocos, lerOpcoes } from "@/lib/callSheet";
import { DESENHO_VAZIO, lerDesenho, type Modalidade, type Unidade } from "@/lib/playbook";
import { prisma } from "@/lib/prisma";
import { exigirPagina } from "@/lib/sessao";

export const dynamic = "force-dynamic";

export default async function CallSheetPage({ params }: { params: Promise<{ id: string }> }) {
  await exigirPagina("playbook");
  const { id } = await params;
  const c = await prisma.callSheet.findUnique({ where: { id } });
  if (!c) notFound();
  const linhas = await prisma.jogada.findMany({
    where: { modalidade: c.modalidade },
    orderBy: [{ unidade: "asc" }, { nome: "asc" }],
    select: { id: true, nome: true, modalidade: true, unidade: true, formacao: true, situacoes: true, pronta: true, desenho: true },
  });
  const jogadas: JogadaParaPdf[] = linhas.map((j) => ({ ...j, descricao: "", modalidade: j.modalidade as Modalidade, unidade: j.unidade as Unidade, desenho: lerDesenho(j.desenho) ?? DESENHO_VAZIO }));
  return (
    <div>
      <CabecalhoPagina titulo="Call sheet" voltar={{ href: "/admin/playbook/call-sheets", rotulo: "Call sheets" }}>
        Mude a ordem dos blocos e das jogadas e veja a folha na hora.
      </CabecalhoPagina>
      <CallSheetEditor url={`/api/admin/playbook/call-sheets/${c.id}`} jogadas={jogadas} nomeInicial={c.nome} blocosIniciais={lerBlocos(c.blocos)} opcoesIniciais={lerOpcoes(c.opcoes)} />
    </div>
  );
}
