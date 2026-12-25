import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { botaoPrimario, botaoSecundario, CabecalhoPagina } from "@/components/AdminUi";
import { PainelEstudo } from "@/components/playbook/PainelEstudo";
import { PlaybookLista, type ItemPlaybook } from "@/components/playbook/PlaybookLista";
import { carregarEstudoDoTime } from "@/lib/estudoDoTimeDados";
import { lerDesenho, DESENHO_VAZIO, type Modalidade, type Unidade } from "@/lib/playbook";
import { exigirPagina } from "@/lib/sessao";

export const dynamic = "force-dynamic";

export default async function PlaybookPage({
  searchParams,
}: {
  searchParams: Promise<{ modalidade?: string }>;
}) {
  await exigirPagina("playbook");
  const { modalidade } = await searchParams;
  const [linhas, estudo] = await Promise.all([
    prisma.jogada.findMany({
    orderBy: [{ unidade: "asc" }, { nome: "asc" }],
    select: {
      id: true,
      nome: true,
      modalidade: true,
      unidade: true,
      formacao: true,
      situacoes: true,
      pronta: true,
      desenho: true,
    },
    }),
    carregarEstudoDoTime(),
  ]);
  const jogadas: ItemPlaybook[] = linhas.map((j) => ({
    ...j,
    modalidade: j.modalidade as Modalidade,
    unidade: j.unidade as Unidade,
    desenho: lerDesenho(j.desenho) ?? DESENHO_VAZIO,
  }));
  // Abre na modalidade pedida, ou na que já tem jogada.
  const inicial: Modalidade =
    modalidade === "flag" || modalidade === "fullpad"
      ? modalidade
      : jogadas.length > 0 && jogadas.every((j) => j.modalidade === "flag")
        ? "flag"
        : "fullpad";
  const prontas = jogadas.filter((j) => j.pronta).length;

  return (
    <div>
      <CabecalhoPagina
        titulo="Playbook"
        acoes={
          <>
            {jogadas.length > 0 && (
              <>
                <Link href={`/admin/playbook/call-sheets?modalidade=${inicial}`} className={botaoSecundario}>
                  Call sheet
                </Link>
                <Link href={`/admin/playbook/pdf?modalidade=${inicial}`} className={botaoSecundario}>
                  Gerar PDF
                </Link>
              </>
            )}
            <Link href={`/admin/playbook/nova?modalidade=${inicial}`} className={botaoPrimario}>
              Nova jogada
            </Link>
          </>
        }
      >
        {jogadas.length === 0
          ? "Jogadas desenhadas na prancheta, com a função de cada posição."
          : `${jogadas.length} ${jogadas.length === 1 ? "jogada" : "jogadas"}, ${prontas} ${prontas === 1 ? "pronta" : "prontas"}.`}
      </CabecalhoPagina>
      {jogadas.length > 0 && <PainelEstudo dados={estudo} jogadas={jogadas} />}
      <PlaybookLista jogadas={jogadas} modalidadeInicial={inicial} />
    </div>
  );
}
