import Link from "next/link";
import { cartao, tituloSecao } from "@/components/AdminUi";
import { BotaoCopiar } from "@/components/BotaoCopiar";
import { Icone } from "@/components/Icone";
import type { ItemPlaybook } from "@/components/playbook/PlaybookLista";
import { JogadaViva } from "@/components/playbook/JogadaViva";
import { Anel, Barra, Iniciais } from "@/components/playbook/Progresso";
import { haQuanto } from "@/lib/estudoDoTime";
import type { carregarEstudoDoTime } from "@/lib/estudoDoTimeDados";

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** No alto do Playbook: a jogada que mais falta estudar, em movimento, e quem está devendo. */
export function PainelEstudo({ dados, jogadas }: { dados: Awaited<ReturnType<typeof carregarEstudoDoTime>>; jogadas: ItemPlaybook[] }) {
  const { porJogada, porAtleta, total, feitos, prontas, ativos, semUnidade, recentes } = dados;
  const vez = porJogada.find((p) => p.total > 0) ?? porJogada[0];
  const jogada = jogadas.find((j) => j.id === vez?.jogada.id) ?? jogadas[0];
  if (!jogada) return null;
  const mensagem = `Faltam estudar o playbook:\n${porAtleta.map((p) => `- ${p.atleta.nome}: ${plural(p.faltam.length, "jogada", "jogadas")}`).join("\n")}\nEntre na área do atleta, dê Play e marque "Estudei".`;
  const aviso =
    prontas === 0
      ? "Marque uma jogada como pronta para os atletas verem."
      : total === 0
        ? "Ninguém recebe jogadas ainda. Marque no cadastro dos atletas a modalidade e a unidade de cada um."
        : null;

  return (
    <div className="mb-6 space-y-6">
      <div className="grid gap-6 xl:grid-cols-[1fr_19rem]">
        <section aria-labelledby="jogada-da-vez" className="grid overflow-hidden rounded-2xl bg-forest-800 text-chalk md:grid-cols-[1.3fr_1fr]">
          <div className="flex items-center bg-[#f4f8f3]">
            <div className="w-full">
              <JogadaViva laco nome={jogada.nome} modalidade={jogada.modalidade} desenho={jogada.desenho} className="block max-h-[22rem] w-full" />
            </div>
          </div>
          <div className="flex flex-col justify-center p-6">
            <p className="text-sm font-semibold text-pitch">
              {aviso ? "Do seu playbook" : vez.faltam.length > 0 ? "A jogada que mais falta estudar" : "Todo mundo em dia"}
            </p>
            <h2 id="jogada-da-vez" className="mt-1 break-words font-heading text-2xl font-bold leading-tight">
              {jogada.nome}
            </h2>
            {jogada.formacao && <p className="mt-1 text-chalk/80">{jogada.formacao}</p>}
            {aviso ? (
              <p className="mt-5 text-[15px]">{aviso}</p>
            ) : (
              <>
                <p className="mb-2 mt-5 text-[15px]">
                  <strong className="tabular-nums">
                    {vez.feitos} de {vez.total}
                  </strong>{" "}
                  estudaram
                </p>
                <Barra claro feito={vez.feitos} total={vez.total} />
              </>
            )}
            <Link
              href={`/admin/playbook/${jogada.id}`}
              className="mt-6 inline-flex min-h-11 items-center self-start rounded-lg bg-pitch px-4 text-[15px] font-semibold text-forest-800 hover:bg-pitch-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Abrir jogada
            </Link>
          </div>
        </section>
        <section aria-label="Resumo do estudo" className={`flex flex-col gap-5 p-5 sm:flex-row sm:items-center xl:flex-col xl:items-stretch ${cartao}`}>
          <div className="flex items-center gap-4 xl:flex-1">
            <Anel feito={feitos} total={total} />
            <p className="text-[15px] leading-snug">
              <strong className="block text-lg">do playbook estudado</strong>
              <span className="text-painel-suave">{total ? `${feitos} de ${total} estudos feitos` : "Começa quando houver jogadas prontas e atletas."}</span>
            </p>
          </div>
          <dl className="grid flex-1 grid-cols-3 divide-x divide-painel-linha border-t border-painel-linha pt-4 text-center sm:border-t-0 sm:pt-0 xl:flex-none xl:border-t xl:pt-4">
            {[
              ["Prontas", prontas],
              ["Atletas", ativos],
              ["Devendo", porAtleta.length],
            ].map(([rotulo, valor]) => (
              <div key={rotulo} className="px-1 py-2">
                <dt className="text-sm text-painel-suave">{rotulo}</dt>
                <dd className="text-2xl font-bold tabular-nums">{valor}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
      {semUnidade > 0 && total > 0 && (
        <p className="rounded-xl bg-[#fff0d2] px-5 py-3 text-[15px] text-[#7a4300]">
          {plural(semUnidade, "atleta ainda não recebe jogadas", "atletas ainda não recebem jogadas")}: falta marcar a modalidade e a unidade no cadastro.
        </p>
      )}
      {total > 0 && (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <section aria-labelledby="faltam" className={`overflow-hidden ${cartao}`}>
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <h2 id="faltam" className={tituloSecao}>
                Quem falta estudar
              </h2>
              {porAtleta.length > 0 && <BotaoCopiar texto={mensagem}>Copiar cobrança</BotaoCopiar>}
            </div>
            {porAtleta.length === 0 ? (
              <p className="border-t border-painel-linha px-5 py-6 text-sm text-painel-suave">Todo mundo em dia com o playbook.</p>
            ) : (
              <ul className="max-h-[24rem] divide-y divide-painel-linha overflow-y-auto border-t border-painel-linha">
                {porAtleta.map((p) => (
                  <li key={p.atleta.id}>
                    <details className="group">
                      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 px-5 py-2.5 hover:bg-painel-fundo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-forest-500 [&::-webkit-details-marker]:hidden">
                        <Iniciais nome={p.atleta.nome} />
                        <span className="min-w-0 flex-1">
                          <span className="mb-1.5 flex justify-between gap-3">
                            <span className="truncate font-medium">
                              {p.atleta.nome} <span className="text-sm font-normal text-painel-suave">{p.atleta.posicao}</span>
                            </span>
                            <span className="shrink-0 text-sm tabular-nums">
                              {p.faltam.length === 1 ? "falta" : "faltam"} <strong>{p.faltam.length}</strong> de {p.total}
                            </span>
                          </span>
                          <Barra feito={p.total - p.faltam.length} total={p.total} />
                        </span>
                        <Icone nome="abaixo" className="h-4 w-4 text-painel-suave transition-transform group-open:rotate-180" />
                      </summary>
                      <p className="flex flex-wrap gap-1.5 px-5 pb-4 pl-[4.5rem] text-sm">
                        {p.faltam.map((j) => (
                          <Link key={j.id} href={`/admin/playbook/${j.id}`} className="rounded-full bg-painel-realce px-3 py-1.5 hover:underline">
                            {j.nome}
                          </Link>
                        ))}
                      </p>
                    </details>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="recentes" className={`overflow-hidden ${cartao}`}>
            <h2 id="recentes" className={`px-5 py-4 ${tituloSecao}`}>
              Últimos estudos
            </h2>
            {recentes.length === 0 ? (
              <p className="border-t border-painel-linha px-5 py-6 text-sm text-painel-suave">Quando um atleta marcar &quot;Estudei&quot;, aparece aqui.</p>
            ) : (
              <ul className="divide-y divide-painel-linha border-t border-painel-linha">
                {recentes.map((e) => (
                  <li key={`${e.atletaId}${e.jogadaId}`} className="flex min-h-16 items-center gap-3 px-5 py-2.5">
                    <Iniciais nome={e.atleta} />
                    <p className="min-w-0 flex-1 text-[15px] leading-snug">
                      <strong className="font-semibold">{e.atleta}</strong> estudou{" "}
                      <Link href={`/admin/playbook/${e.jogadaId}`} className="font-medium underline-offset-2 hover:underline">
                        {e.jogada}
                      </Link>
                    </p>
                    <span className="shrink-0 text-sm text-painel-suave">{haQuanto(e.em)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
