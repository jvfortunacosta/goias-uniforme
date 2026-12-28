import { motivoSemConteudo, SemConteudo } from "@/components/atleta/SemConteudo";
import { AbasDaAula } from "@/components/sala/AbasDaAula";
import { LivroDeRotas } from "@/components/sala/LivroDeRotas";
import { QuizDeRotas } from "@/components/sala/QuizDeRotas";
import { prisma } from "@/lib/prisma";
import { modalidadeDaAula } from "@/lib/rotas";
import { exigirAtleta } from "@/lib/sessaoAtleta";

export const dynamic = "force-dynamic";

export default async function SalaDoAtletaPage({ searchParams }: { searchParams: Promise<{ atleta?: string; m?: string }> }) {
  const { atleta: escolhido, m } = await searchParams;
  const { acessos, acesso, pode } = await exigirAtleta("esportivo", escolhido);
  const { atleta } = acesso;
  const modalidade = modalidadeDaAula(m, atleta.modalidades);
  const nota = pode ? await prisma.quizDeRotas.findUnique({ where: { atletaId_modalidade: { atletaId: atleta.id, modalidade } } }) : null;

  return (
    <>
      <h1 className="font-heading text-2xl font-bold">Sala de aula</h1>
      <p className="mb-5 mt-1 text-[15px] text-painel-suave">Aprenda a árvore de rotas e teste no quiz.</p>
      {pode ? (
        <>
          <AbasDaAula base="/atleta/sala" atual={modalidade} atleta={acessos.length > 1 ? atleta.id : undefined} />
          {/* Durante o quiz o livro some: a resposta está nele. */}
          <div key={`${atleta.id}${modalidade}`} className="space-y-8 [&:has([data-rodando])>:last-child]:hidden">
            <QuizDeRotas atletaId={atleta.id} modalidade={modalidade} melhor={nota?.melhor ?? null} />
            <LivroDeRotas modalidade={modalidade} />
          </div>
        </>
      ) : (
        // As rotas não dependem de ataque ou defesa: só de estar ativo.
        <SemConteudo titulo="Sala de aula fechada">{motivoSemConteudo(false, atleta)}</SemConteudo>
      )}
    </>
  );
}
