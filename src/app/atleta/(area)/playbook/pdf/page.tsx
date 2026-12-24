import { redirect } from "next/navigation";
import { CabecalhoPagina } from "@/components/AdminUi";
import { motivoSemConteudo } from "@/components/atleta/SemConteudo";
import { PlaybookPdf, type JogadaParaPdf } from "@/components/playbook/PlaybookPdf";
import { jogadasDoAtleta } from "@/lib/conteudoAtleta";
import { pdfDosAtletasLiberado } from "@/lib/pdfDosAtletas";
import { DESENHO_VAZIO, lerDesenho, type Modalidade, type Unidade } from "@/lib/playbook";
import { exigirAtleta } from "@/lib/sessaoAtleta";

export const dynamic = "force-dynamic";

export default async function PdfDoAtletaPage({ searchParams }: { searchParams: Promise<{ atleta?: string }> }) {
  const { acessos, acesso, pode } = await exigirAtleta("esportivo", (await searchParams).atleta);
  const { atleta } = acesso;
  const voltar = `/atleta/playbook${acessos.length > 1 ? `?atleta=${atleta.id}` : ""}`;
  if (motivoSemConteudo(pode, atleta) || !(await pdfDosAtletasLiberado())) redirect(voltar);
  const linhas = await jogadasDoAtleta(atleta);
  if (linhas.length === 0) redirect(voltar);
  // Só o que vai para a folha: o resto da ficha da jogada não sai do servidor.
  const jogadas: JogadaParaPdf[] = linhas.map((j) => ({
    id: j.id,
    nome: j.nome,
    modalidade: j.modalidade as Modalidade,
    unidade: j.unidade as Unidade,
    formacao: j.formacao,
    situacoes: j.situacoes,
    descricao: j.descricao,
    pronta: true,
    desenho: lerDesenho(j.desenho) ?? DESENHO_VAZIO,
  }));
  return (
    <>
      <CabecalhoPagina titulo="Meu playbook em PDF" voltar={{ href: voltar, rotulo: "Jogadas" }}>
        Escolha as jogadas e quantas vão em cada folha.
      </CabecalhoPagina>
      <PlaybookPdf jogadas={jogadas} modalidadeInicial={jogadas[0].modalidade} tituloInicial="Playbook Goiás F.A." atleta={atleta.nome} />
    </>
  );
}
