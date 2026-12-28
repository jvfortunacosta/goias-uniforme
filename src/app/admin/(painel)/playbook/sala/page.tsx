import { CabecalhoPagina, cartao, Selo, tituloSecao } from "@/components/AdminUi";
import { Iniciais } from "@/components/playbook/Progresso";
import { AbasDaAula } from "@/components/sala/AbasDaAula";
import { LivroDeRotas } from "@/components/sala/LivroDeRotas";
import { QuizDeRotas } from "@/components/sala/QuizDeRotas";
import { haQuanto } from "@/lib/estudoDoTime";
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
    select: { id: true, nome: true, posicao: true, quizzes: { where: { modalidade } } },
  });
  // Quem ainda não fez vem primeiro, depois as notas mais baixas.
  const lista = atletas.map((a) => ({ ...a, nota: a.quizzes[0] ?? null })).sort((a, b) => (a.nota?.melhor ?? -1) - (b.nota?.melhor ?? -1));
  const fizeram = lista.flatMap((a) => (a.nota ? [a.nota] : []));
  const erradas = maisErradas(fizeram).slice(0, 3);
  return (
    <div>
      <CabecalhoPagina titulo="Sala de aula">O atleta aprende as rotas, e você vê quem já sabe.</CabecalhoPagina>
      <AbasDaAula base="/admin/playbook/sala" atual={modalidade} />
      <div key={modalidade} className="space-y-8">
        <section aria-labelledby="notas" className={`overflow-hidden ${cartao}`}>
          <div className="px-5 py-4">
            <h2 id="notas" className={tituloSecao}>Quiz do time</h2>
            <p className="mt-1 text-[15px] text-painel-suave">{lista.length ? `${fizeram.length} de ${lista.length} atletas já fizeram.` : "Quando houver atletas ativos nesta modalidade, as notas aparecem aqui."}</p>
            {erradas.length > 0 && <p className="mt-2 text-[15px]"><strong className="font-semibold">Mais erradas na última rodada:</strong> {erradas.map((e) => `${ARVORES[modalidade][e.numero].nome} (${e.pessoas} ${e.pessoas === 1 ? "atleta" : "atletas"})`).join(", ")}</p>}
          </div>
          {lista.length > 0 && (
            <ul className="divide-y divide-painel-linha border-t border-painel-linha">
              {lista.map((a) => (
                <li key={a.id} className="flex min-h-14 items-center gap-3 px-5 py-2.5">
                  <Iniciais nome={a.nome} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{a.nome} <span className="text-sm font-normal text-painel-suave">{a.posicao}</span></p>
                    {a.nota && <p className="text-sm text-painel-suave">Última: {a.nota.acertos} de {PERGUNTAS}, {haQuanto(a.nota.em)}. Fez {a.nota.vezes} {a.nota.vezes === 1 ? "vez" : "vezes"}.</p>}
                  </div>
                  {a.nota ? <Selo tom={a.nota.melhor === PERGUNTAS ? "sucesso" : "neutro"}>Melhor: {a.nota.melhor} de {PERGUNTAS}</Selo> : <Selo tom="alerta">Não fez</Selo>}
                </li>
              ))}
            </ul>
          )}
        </section>
        <LivroDeRotas modalidade={modalidade} />
        <QuizDeRotas modalidade={modalidade} />
      </div>
    </div>
  );
}
