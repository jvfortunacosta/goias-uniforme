"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { botaoPrimario, botaoSecundario, Selo } from "@/components/AdminUi";
import { FormPagamento } from "@/components/FormPagamento";
import { Icone, type NomeIcone } from "@/components/Icone";
import { Janela } from "@/components/Janela";
import { enviarJson } from "@/lib/enviarJson";
import { formatCents } from "@/lib/format";
import { diaCompleto, maiuscula, mesEAno, nomeDoMes, rotuloForma, type Situacao } from "@/lib/mensalidades";

export type MesFicha = {
  competencia: string;
  /** null: a mensalidade desse mês ainda não foi lançada. */
  mensalidade: {
    id: string;
    situacao: Situacao;
    valorCents: number;
    vencimento: string;
    pagoEm: string | null;
    forma: string | null;
    manual: boolean;
    link: string | null;
  } | null;
  podeLancar: boolean;
};

const VISUAL: Record<Situacao, { rotulo: string; tom: "sucesso" | "erro" | "info" | "neutro"; icone: NomeIcone; caixa: string }> = {
  paga: { rotulo: "Pago", tom: "sucesso", icone: "certo", caixa: "border-[#bfe0cc] bg-[#eef8f1] text-[#00592a]" },
  atrasada: { rotulo: "Atrasado", tom: "erro", icone: "alerta", caixa: "border-[#f0bdb7] bg-[#fdf0ee] text-[#9b1c14]" },
  a_vencer: { rotulo: "A vencer", tom: "info", icone: "relogio", caixa: "border-[#b9d9ec] bg-sky-50 text-sky-800" },
  acordo: { rotulo: "Em acordo", tom: "info", icone: "relogio", caixa: "border-[#b9d9ec] bg-sky-50 text-sky-800" },
  isenta: { rotulo: "Isento", tom: "neutro", icone: "fechar", caixa: "border-painel-linha bg-painel-fundo text-painel-suave" },
};

type Acao = "isentar" | "voltar_a_cobrar" | "atualizar_valor" | "desfazer_pagamento";

// Os 12 meses do ano. Tocar num mês abre os detalhes e o que dá pra fazer nele.
export function MesesDoAtleta({
  atletaId,
  meses,
  valorAtualCents,
  hoje,
}: {
  atletaId: string;
  meses: MesFicha[];
  valorAtualCents: number;
  hoje: string;
}) {
  const router = useRouter();
  const [competencia, setCompetencia] = useState<string | null>(null);
  const [pagando, setPagando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const escolhido = meses.find((m) => m.competencia === competencia) ?? null;
  const m = escolhido?.mensalidade ?? null;

  function abrir(c: string) {
    setCompetencia(c);
    setPagando(false);
    setCopiado(false);
    setErro(null);
  }
  const fechar = () => setCompetencia(null);

  async function enviar(metodo: string, url: string, corpo: unknown) {
    setOcupado(true);
    setErro(null);
    const r = await enviarJson(metodo, url, corpo);
    setOcupado(false);
    if (!r.ok) return setErro(r.erro);
    fechar();
    router.refresh();
  }
  const mudar = (acao: Acao) => enviar("PUT", `/api/admin/mensalidades/${m!.id}`, { acao });

  async function copiar(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopiado(true);
    } catch {
      setErro("Não deu pra copiar. Abra o link e copie o endereço.");
    }
  }

  return (
    <>
      <ol className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
        {meses.map(({ competencia: c, mensalidade, podeLancar }) => {
          const nome = maiuscula(nomeDoMes(c).slice(0, 3));
          if (!mensalidade && !podeLancar) {
            return (
              <li key={c} className="rounded-xl border border-dashed border-painel-linha px-3 py-2.5 text-painel-suave">
                <span className="block text-sm font-semibold">{nome}</span>
                <span className="mt-1 block text-[13px] max-sm:sr-only">Sem cobrança</span>
              </li>
            );
          }
          const visual = mensalidade && VISUAL[mensalidade.situacao];
          return (
            <li key={c}>
              <button
                type="button"
                onClick={() => abrir(c)}
                aria-label={`${maiuscula(mesEAno(c))}: ${visual?.rotulo ?? "não lançado"}. Ver opções`}
                className={`h-full w-full rounded-xl border px-3 py-2.5 text-left transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 focus-visible:ring-offset-2 ${
                  visual?.caixa ?? "border-dashed border-painel-controle bg-white text-painel-suave"
                }`}
              >
                <span className="flex items-center justify-between text-sm font-semibold text-painel-tinta">
                  {nome}
                  <Icone nome={visual?.icone ?? "adicionar"} className="h-4 w-4" />
                </span>
                <span className="mt-1 block text-[13px] font-medium">{visual?.rotulo ?? "Lançar"}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <Janela aberta={escolhido !== null} titulo={competencia ? maiuscula(mesEAno(competencia)) : ""} aoFechar={fechar}>
        {escolhido && !m && (
          <>
            <p className="text-[15px] text-painel-suave">
              Esta mensalidade ainda não foi lançada. O valor será {formatCents(valorAtualCents)}.
            </p>
            <button
              type="button"
              disabled={ocupado}
              onClick={() =>
                enviar("POST", "/api/admin/mensalidades/lancar", { competencia: escolhido.competencia, atletaId })
              }
              className={`${botaoPrimario} mt-5 w-full`}
            >
              {ocupado ? "Lançando..." : "Lançar mensalidade"}
            </button>
          </>
        )}

        {escolhido && m && pagando && (
          <FormPagamento
            atletaId={atletaId}
            hoje={hoje}
            meses={[
              {
                id: m.id,
                competencia: escolhido.competencia,
                valorCents: m.valorCents,
                atrasada: m.situacao === "atrasada",
              },
            ]}
            aoSalvar={fechar}
          />
        )}

        {m && !pagando && (
          <>
            <dl className="grid grid-cols-[auto_1fr] items-center gap-x-5 gap-y-2.5 text-[15px]">
              <dt className="text-painel-suave">Situação</dt>
              <dd>
                <Selo tom={VISUAL[m.situacao].tom}>{VISUAL[m.situacao].rotulo}</Selo>
              </dd>
              <dt className="text-painel-suave">Valor</dt>
              <dd className="font-semibold tabular-nums">{formatCents(m.valorCents)}</dd>
              <dt className="text-painel-suave">Vencimento</dt>
              <dd className="tabular-nums">{diaCompleto(m.vencimento)}</dd>
              {m.pagoEm && (
                <>
                  <dt className="text-painel-suave">Pagamento</dt>
                  <dd>
                    {rotuloForma(m.forma) ?? "Pago"} em {diaCompleto(m.pagoEm)}
                    {m.manual && <span className="block text-sm text-painel-suave">Registrado pela equipe</span>}
                  </dd>
                </>
              )}
            </dl>
            <div className="mt-5 grid gap-2">
              {(m.situacao === "atrasada" || m.situacao === "a_vencer") && (
                <>
                  <button type="button" onClick={() => setPagando(true)} className={botaoPrimario}>
                    Registrar pagamento
                  </button>
                  {m.link && (
                    <button type="button" onClick={() => copiar(m.link!)} className={botaoSecundario}>
                      <span aria-live="polite">{copiado ? "Link copiado" : "Copiar link de pagamento"}</span>
                    </button>
                  )}
                  {valorAtualCents > 0 && valorAtualCents !== m.valorCents && (
                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={() => mudar("atualizar_valor")}
                      className={botaoSecundario}
                    >
                      Mudar valor para {formatCents(valorAtualCents)}
                    </button>
                  )}
                  <button type="button" disabled={ocupado} onClick={() => mudar("isentar")} className={botaoSecundario}>
                    Isentar este mês
                  </button>
                </>
              )}
              {m.situacao === "acordo" && (
                <p className="text-sm text-painel-suave">Este mês é pago pelas parcelas do acordo, na ficha do atleta.</p>
              )}
              {m.situacao === "isenta" && (
                <button type="button" disabled={ocupado} onClick={() => mudar("voltar_a_cobrar")} className={botaoSecundario}>
                  Voltar a cobrar
                </button>
              )}
              {m.situacao === "paga" && m.manual && (
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => mudar("desfazer_pagamento")}
                  className={botaoSecundario}
                >
                  Desfazer pagamento
                </button>
              )}
            </div>
          </>
        )}
        {erro && (
          <p role="alert" className="mt-4 text-sm text-red-700">
            {erro}
          </p>
        )}
      </Janela>
    </>
  );
}
