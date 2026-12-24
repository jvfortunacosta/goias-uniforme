import { prisma } from "@/lib/prisma";
import { CabecalhoPagina } from "@/components/AdminUi";
import { PdfDosAtletas } from "@/components/playbook/PdfDosAtletas";
import { PlaybookPdf, type JogadaParaPdf } from "@/components/playbook/PlaybookPdf";
import { DESENHO_VAZIO, lerDesenho, type Modalidade, type Unidade } from "@/lib/playbook";
import { pdfDosAtletasLiberado } from "@/lib/pdfDosAtletas";
import { exigirPagina } from "@/lib/sessao";

export const dynamic = "force-dynamic";

export default async function PlaybookPdfPage({ searchParams }: { searchParams: Promise<{ modalidade?: string }> }) {
  await exigirPagina("playbook");
  const { modalidade } = await searchParams;
  const linhas = await prisma.jogada.findMany({
    orderBy: [{ unidade: "asc" }, { nome: "asc" }],
    select: { id: true, nome: true, modalidade: true, unidade: true, formacao: true, situacoes: true, descricao: true, pronta: true, desenho: true },
  });
  const jogadas: JogadaParaPdf[] = linhas.map((j) => ({
    ...j,
    modalidade: j.modalidade as Modalidade,
    unidade: j.unidade as Unidade,
    desenho: lerDesenho(j.desenho) ?? DESENHO_VAZIO,
  }));
  return (
    <div>
      <CabecalhoPagina titulo="Playbook em PDF" voltar={{ href: "/admin/playbook", rotulo: "Playbook" }}>
        Escolha as jogadas, a ordem e quantas vão em cada folha.
      </CabecalhoPagina>
      <PdfDosAtletas url="/api/admin/playbook/config" liberado={await pdfDosAtletasLiberado()} />
      <PlaybookPdf jogadas={jogadas} modalidadeInicial={modalidade === "flag" ? "flag" : "fullpad"} tituloInicial="Playbook Goiás F.A." />
    </div>
  );
}
