"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AbasFiltro, botaoSecundario, CampoBusca, campoTexto, cartao, EstadoVazio, Selo } from "@/components/AdminUi";
import { BotaoCobrar } from "@/components/BotaoCobrar";
import { formatCents } from "@/lib/format";
import { diaEMes, rotuloForma } from "@/lib/mensalidades";
import type { LinhaMes } from "@/lib/mensalidadesPainel";
import { normalizarNome } from "@/lib/seletivaAtletas";

type Aba = "atrasados" | "a_vencer" | "pagos" | "isentos" | "todos";

const ABAS: { valor: Aba; label: string }[] = [
  { valor: "atrasados", label: "Atrasados" },
  { valor: "a_vencer", label: "A vencer" },
  { valor: "pagos", label: "Pagos" },
  { valor: "isentos", label: "Isentos" },
  { valor: "todos", label: "Todos" },
];

// "Atrasados" inclui quem pagou este mês mas ainda deve algum anterior.
function estaNaAba(l: LinhaMes, aba: Aba) {
  if (aba === "atrasados") return l.mesesAtrasados > 0;
  if (aba === "a_vencer") return l.situacao === "a_vencer";
  if (aba === "pagos") return l.situacao === "paga";
  if (aba === "isentos") return l.situacao === "isenta";
  return true;
}

function SituacaoMes({ linha }: { linha: LinhaMes }) {
  if (linha.mesesAtrasados > 0) {
    return (
      <Selo tom={linha.mesesAtrasados > 1 ? "erro" : "alerta"}>
        {linha.mesesAtrasados} {linha.mesesAtrasados === 1 ? "mês" : "meses"}
        <span className="sr-only"> de atraso</span>
      </Selo>
    );
  }
  if (linha.situacao === "paga") return <Selo tom="sucesso">Pago</Selo>;
  if (linha.situacao === "isenta") return <Selo tom="neutro">Isento</Selo>;
  if (linha.situacao === "acordo") return <Selo tom="info">Em acordo</Selo>;
  return <Selo tom="info">A vencer</Selo>;
}

function quando(iso: string, hoje: string) {
  const dia = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(iso));
  const dias = Math.round((Date.parse(hoje) - Date.parse(dia)) / 86_400_000);
  if (dias <= 0) return "hoje";
  return dias === 1 ? "ontem" : `em ${diaEMes(dia)}`;
}

function detalhe(l: LinhaMes, hoje: string) {
  if (l.mesesAtrasados === 0 && l.pagoEm) return `${rotuloForma(l.formaPagamento) ?? "Pago"} em ${diaEMes(l.pagoEm)}`;
  if (l.situacao === "isenta" && l.mesesAtrasados === 0) return "Não será cobrado";
  if (l.situacao === "acordo" && l.mesesAtrasados === 0) return "Cobrado nas parcelas do acordo";
  if (l.falta) return `Cadastro: falta ${l.falta}`;
  if (!l.ultimoAviso) return "Sem aviso ainda";
  return `${l.ultimoAviso.tipo === "email" ? "E-mail" : "WhatsApp"} ${quando(l.ultimoAviso.em, hoje)}`;
}

const valor = (l: LinhaMes) => (l.mesesAtrasados > 0 ? l.devidoCents : l.valorCents);
const podeCobrar = (l: LinhaMes) => l.mesesAtrasados > 0 || l.situacao === "a_vencer";

export function MensalidadesLista({ linhas, hoje }: { linhas: LinhaMes[]; hoje: string }) {
  const [aba, setAba] = useState<Aba>(() =>
    linhas.some((l) => l.mesesAtrasados > 0) ? "atrasados" : linhas.some((l) => l.situacao === "a_vencer") ? "a_vencer" : "todos"
  );
  const [texto, setTexto] = useState("");
  const [plano, setPlano] = useState("");

  const planos = useMemo(() => [...new Set(linhas.map((l) => l.plano))].sort(), [linhas]);
  const filtradas = useMemo(() => {
    const termo = normalizarNome(texto);
    return linhas.filter((l) => (!plano || l.plano === plano) && (!termo || normalizarNome(l.nome).includes(termo)));
  }, [linhas, texto, plano]);
  const contagem = useMemo(
    () => Object.fromEntries(ABAS.map((a) => [a.valor, filtradas.filter((l) => estaNaAba(l, a.valor)).length])),
    [filtradas]
  ) as Record<Aba, number>;
  const visiveis = filtradas.filter((l) => estaNaAba(l, aba));

  // A última baixa pode esvaziar a aba: volta pra lista inteira.
  const abaVazia = !linhas.some((l) => estaNaAba(l, aba));
  useEffect(() => {
    if (abaVazia && aba !== "atrasados") setAba("todos");
  }, [abaVazia, aba]);

  return (
    <section aria-label="Mensalidades do mês" className={cartao}>
      <AbasFiltro
        rotulo="Situação"
        valor={aba}
        aoMudar={setAba}
        opcoes={ABAS.filter(
          (a) => (a.valor !== "isentos" && a.valor !== "a_vencer") || contagem[a.valor] > 0 || aba === a.valor
        ).map((a) => ({ ...a, total: contagem[a.valor] }))}
      />
      <div className="flex flex-wrap gap-2.5 border-b border-painel-linha px-4 py-3.5 sm:px-5">
        <CampoBusca rotulo="Buscar atleta" exemplo="Buscar" valor={texto} aoMudar={setTexto} />
        {planos.length > 1 && (
          <select
            aria-label="Categoria"
            value={plano}
            onChange={(e) => setPlano(e.target.value)}
            className={`${campoTexto} !w-[10.25rem] flex-none sm:!w-52`}
          >
            <option value="">Categoria: todas</option>
            {planos.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        )}
      </div>
      <p className="sr-only" role="status" aria-atomic="true">
        {visiveis.length} {visiveis.length === 1 ? "atleta" : "atletas"}
      </p>

      {visiveis.length === 0 ? (
        texto || plano ? (
          <EstadoVazio
            titulo="Nenhum atleta encontrado."
            acoes={
              <button
                type="button"
                onClick={() => {
                  setTexto("");
                  setPlano("");
                }}
                className={botaoSecundario}
              >
                Limpar busca
              </button>
            }
          />
        ) : (
          <EstadoVazio icone="certo" titulo={aba === "atrasados" ? "Ninguém está atrasado." : "Nada por aqui."} />
        )
      ) : (
        <>
          <table className="hidden w-full table-fixed text-[15px] md:table">
            <thead>
              <tr className="border-b border-painel-linha bg-painel-fundo/60 text-left text-[13px] text-painel-suave">
                <th scope="col" className="py-2.5 pl-5 pr-3 font-semibold">Atleta</th>
                <th scope="col" className="w-28 px-3 py-2.5 font-semibold">Situação</th>
                <th scope="col" className="w-32 px-3 py-2.5 text-right font-semibold">
                  {aba === "atrasados" ? "Valor devido" : "Valor"}
                </th>
                <th scope="col" className="w-[26%] py-2.5 pl-8 pr-3 font-semibold">
                  {aba === "pagos" ? "Pagamento" : aba === "todos" ? "Pagamento ou aviso" : "Último aviso"}
                </th>
                <th scope="col" className="w-36 py-2.5 pl-3 pr-5">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e9edea]">
              {visiveis.map((l) => (
                <tr key={l.atletaId} className="relative transition-colors hover:bg-painel-fundo/70">
                  <th scope="row" className="py-3 pl-5 pr-3 text-left font-normal">
                    <Link
                      href={`/admin/atletas/${l.atletaId}`}
                      className="break-words font-semibold after:absolute after:inset-0 hover:text-forest-500 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-forest-500"
                    >
                      {l.nome}
                    </Link>
                    <span className="block text-[13px] text-painel-suave">
                      {l.plano}
                      {!l.ativo && ", inativo"}
                    </span>
                  </th>
                  <td className="px-3 py-3">
                    <SituacaoMes linha={l} />
                  </td>
                  <td className="px-3 py-3 text-right font-semibold tabular-nums">{formatCents(valor(l))}</td>
                  <td className={`py-3 pl-8 pr-3 ${l.falta && podeCobrar(l) ? "text-[#7a4300]" : "text-painel-suave"}`}>
                    {detalhe(l, hoje)}
                  </td>
                  <td className="py-3 pl-3 pr-5 text-right">
                    {podeCobrar(l) && (
                      <span className="relative z-10">
                        <BotaoCobrar atletaId={l.atletaId} nome={l.nome} />
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <ul className="divide-y divide-painel-linha md:hidden">
            {visiveis.map((l) => (
              <li key={l.atletaId} className="relative flex items-center gap-3 px-4 py-3.5">
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/admin/atletas/${l.atletaId}`}
                    className="block truncate font-semibold after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-forest-500"
                  >
                    {l.nome}
                  </Link>
                  <p className="mt-1 flex items-center gap-2">
                    <span className="font-semibold tabular-nums">{formatCents(valor(l))}</span>
                    <SituacaoMes linha={l} />
                  </p>
                  <p className="mt-1 text-[13px] text-painel-suave">{detalhe(l, hoje)}</p>
                </div>
                {podeCobrar(l) && (
                  <span className="relative z-10 shrink-0">
                    <BotaoCobrar atletaId={l.atletaId} nome={l.nome} />
                  </span>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
