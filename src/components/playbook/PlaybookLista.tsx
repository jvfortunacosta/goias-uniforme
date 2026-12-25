"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { JogadaViva } from "@/components/playbook/JogadaViva";
import { AbasFiltro, botaoPrimario, CampoBusca, cartao, EstadoVazio, Selo } from "@/components/AdminUi";
import { MODALIDADES, rotuloUnidade, UNIDADES, type Desenho, type Modalidade, type Unidade } from "@/lib/playbook";

export type ItemPlaybook = {
  id: string;
  nome: string;
  modalidade: Modalidade;
  unidade: Unidade;
  formacao: string;
  situacoes: string[];
  pronta: boolean;
  desenho: Desenho;
};

const semAcento = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

export function PlaybookLista({ jogadas, modalidadeInicial }: { jogadas: ItemPlaybook[]; modalidadeInicial: Modalidade }) {
  const [modalidade, setModalidade] = useState<Modalidade>(modalidadeInicial);
  const [unidade, setUnidade] = useState<Unidade | "todas">("todas");
  const [busca, setBusca] = useState("");

  const daModalidade = useMemo(() => jogadas.filter((j) => j.modalidade === modalidade), [jogadas, modalidade]);
  const visiveis = useMemo(() => {
    const termo = semAcento(busca.trim());
    return daModalidade.filter(
      (j) =>
        (unidade === "todas" || j.unidade === unidade) &&
        (!termo || semAcento([j.nome, j.formacao, ...j.situacoes].join(" ")).includes(termo))
    );
  }, [daModalidade, unidade, busca]);

  const novaHref = `/admin/playbook/nova?modalidade=${modalidade}${unidade !== "todas" ? `&unidade=${unidade}` : ""}`;
  const chip = (ativo: boolean) =>
    `inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 ${
      ativo ? "border-forest-500 bg-forest-500 text-white" : "border-painel-controle bg-white text-painel-tinta hover:bg-painel-fundo"
    }`;

  return (
    <div className={`overflow-hidden ${cartao}`}>
      <AbasFiltro
        rotulo="Modalidade"
        opcoes={MODALIDADES.map((m) => ({
          valor: m.valor,
          label: m.label,
          total: jogadas.filter((j) => j.modalidade === m.valor).length,
        }))}
        valor={modalidade}
        aoMudar={(m) => setModalidade(m)}
      />
      <div className="flex flex-wrap items-center gap-3 border-b border-painel-linha px-5 py-4">
        <div role="group" aria-label="Unidade" className="flex gap-2 overflow-x-auto [scrollbar-width:none]">
          {[{ valor: "todas" as const, label: "Todas" }, ...UNIDADES].map((u) => {
            const total =
              u.valor === "todas" ? daModalidade.length : daModalidade.filter((j) => j.unidade === u.valor).length;
            return (
              <button
                key={u.valor}
                type="button"
                aria-pressed={unidade === u.valor}
                onClick={() => setUnidade(u.valor)}
                className={chip(unidade === u.valor)}
              >
                {u.label} <span className="tabular-nums opacity-80">{total}</span>
              </button>
            );
          })}
        </div>
        <CampoBusca rotulo="Buscar jogada" exemplo="Buscar por nome, formação ou situação" valor={busca} aoMudar={setBusca} />
      </div>

      {visiveis.length === 0 ? (
        <EstadoVazio
          icone="playbook"
          titulo={daModalidade.length === 0 ? "Nenhuma jogada ainda" : "Nenhuma jogada encontrada"}
          acoes={
            daModalidade.length === 0 ? (
              <Link href={novaHref} className={botaoPrimario}>
                Desenhar a primeira jogada
              </Link>
            ) : undefined
          }
        >
          {daModalidade.length === 0
            ? "Desenhe a jogada na prancheta e escreva a função de cada posição."
            : "Mude o filtro ou a busca."}
        </EstadoVazio>
      ) : (
        <ul className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">
          {visiveis.map((j, i) => (
            <li
              key={`${unidade}-${j.id}`}
              data-jogada
              className="entra group relative overflow-hidden rounded-xl border border-painel-linha bg-white transition duration-200 hover:-translate-y-0.5 hover:border-forest-500 hover:shadow-lg"
              style={{ animationDelay: `${Math.min(i, 8) * 35}ms` }}
            >
              <JogadaViva
                nome={j.nome}
                modalidade={j.modalidade}
                desenho={j.desenho}
                className={`block w-full bg-[#f4f8f3] ${j.modalidade === "flag" ? "aspect-[4/3]" : "aspect-[16/9]"}`}
              />
              <div className="border-t border-painel-linha px-4 py-3">
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/admin/playbook/${j.id}`}
                    className="font-semibold leading-snug text-painel-tinta after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-forest-500"
                  >
                    {j.nome}
                  </Link>
                  <Selo tom={j.pronta ? "sucesso" : "neutro"}>{j.pronta ? "Pronta" : "Rascunho"}</Selo>
                </div>
                <p className="mt-0.5 text-sm text-painel-suave">
                  {[rotuloUnidade(j.unidade), j.formacao].filter(Boolean).join(" · ")}
                </p>
                {j.situacoes.length > 0 && (
                  <p className="mt-1.5 flex flex-wrap gap-1">
                    {j.situacoes.map((s) => (
                      <span key={s} className="rounded-full bg-painel-fundo px-2 py-0.5 text-xs text-painel-suave">
                        {s}
                      </span>
                    ))}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
