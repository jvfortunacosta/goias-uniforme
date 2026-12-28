import { CabecalhoPagina, cartao, tituloSecao } from "@/components/AdminUi";
import { Icone } from "@/components/Icone";
import { AbasDaAula } from "@/components/sala/AbasDaAula";
import { LivroDeRotas } from "@/components/sala/LivroDeRotas";
import { QuizDeRotas } from "@/components/sala/QuizDeRotas";
import { prisma } from "@/lib/prisma";
import { ARVORES, maisErradas, modalidadeDaAula, PERGUNTAS } from "@/lib/rotas";
import { exigirPagina } from "@/lib/sessao";

export const dynamic = "force-dynamic";

export default async function SalaDaComissaoPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  await exigirPagina("playbook");
  const modalidade = modalidadeDaAula((await searchParams).m);
  const atletas = await prisma.atleta.findMany({
    where: { ativo: true, OR: [{ modalidades: { has: modalidade } }, { modalidades: { isEmpty: true } }] },
    orderBy: { nome: "asc" },
    select: { id: true, nome: true, quizzes: { where: { modalidade } } },
  });
  // As notas mais baixas primeiro. Quem não fez fica recolhido, para a lista não tomar a tela.
  const comNota = atletas.filter((a) => a.quizzes.length > 0).sort((a, b) => a.quizzes[0].melhor - b.quizzes[0].melhor);
  const semNota = atletas.filter((a) => a.quizzes.length === 0);
  const erradas = maisErradas(comNota.map((a) => a.quizzes[0])).slice(0, 3);
  return (
    <div>
      <CabecalhoPagina titulo="Sala de aula">O atleta aprende as rotas, e você vê quem já sabe.</CabecalhoPagina>
      <AbasDaAula base="/admin/playbook/sala" atual={modalidade} />
      <div key={modalidade} className="space-y-8">
        <section aria-labelledby="notas" className={`overflow-hidden ${cartao}`}>
          <div className="px-5 py-4">
            <h2 id="notas" className={tituloSecao}>Quiz do time</h2>
            <p className="mt-1 text-[15px] text-painel-suave">{atletas.length ? `${comNota.length} de ${atletas.length} atletas já fizeram.${comNota.length ? " Aqui fica a melhor nota de cada um." : ""}` : "Quando houver atletas ativos nesta modalidade, as notas aparecem aqui."}</p>
            {erradas.length > 0 && <p className="mt-2 text-[15px]"><strong className="font-semibold">Mais erradas na última rodada:</strong> {erradas.map((e) => `${ARVORES[modalidade][e.numero].nome} (${e.pessoas} ${e.pessoas === 1 ? "atleta" : "atletas"})`).join(", ")}</p>}
          </div>
          {comNota.length > 0 && (
            <ul className="grid gap-x-10 border-t border-painel-linha px-5 py-2 sm:grid-cols-2 xl:grid-cols-3">
              {comNota.map((a) => (
                <li key={a.id} className="flex min-h-10 items-center justify-between gap-3 text-[15px]">
                  <span className="min-w-0 truncate">{a.nome}</span>
                  <span className="shrink-0 tabular-nums text-painel-suave"><strong className="font-bold text-painel-tinta">{a.quizzes[0].melhor}</strong> de {PERGUNTAS}</span>
                </li>
              ))}
            </ul>
          )}
          {semNota.length > 0 && (
            <details className="group border-t border-painel-linha">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-5 text-[15px] font-medium hover:bg-painel-fundo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-forest-500 [&::-webkit-details-marker]:hidden">
                Ver quem ainda não fez ({semNota.length})
                <Icone nome="direita" className="h-4 w-4 shrink-0 text-painel-suave transition-transform group-open:rotate-90 motion-reduce:transition-none" />
              </summary>
              <ul className="grid gap-x-10 px-5 pb-4 text-[15px] text-painel-suave sm:grid-cols-2 xl:grid-cols-3">
                {semNota.map((a) => <li key={a.id} className="truncate py-1">{a.nome}</li>)}
              </ul>
            </details>
          )}
        </section>
        <LivroDeRotas modalidade={modalidade} />
        <QuizDeRotas modalidade={modalidade} />
      </div>
    </div>
  );
}
