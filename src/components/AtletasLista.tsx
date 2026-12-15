"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AbasFiltro, botaoSecundario, CampoBusca, campoTexto, cartao, EstadoVazio, Selo } from "@/components/AdminUi";
import { formatarTelefone } from "@/lib/contato";
import { formatCents } from "@/lib/format";
import type { LinhaAtleta } from "@/lib/mensalidadesPainel";
import { normalizarNome } from "@/lib/seletivaAtletas";

type Aba = "ativos" | "incompletos" | "inativos";
const ABAS: { valor: Aba; label: string }[] = [
  { valor: "ativos", label: "Ativos" },
  { valor: "incompletos", label: "Cadastro incompleto" },
  { valor: "inativos", label: "Inativos" },
];
const estaNaAba = (a: LinhaAtleta, aba: Aba) =>
  aba === "inativos" ? !a.ativo : a.ativo && (aba === "ativos" || a.falta !== null);

function SituacaoAtleta({ atleta }: { atleta: LinhaAtleta }) {
  if (atleta.mesesAtrasados > 0) return <Selo tom="erro">Deve {formatCents(atleta.devidoCents)}</Selo>;
  return atleta.ativo ? <Selo tom="sucesso">Em dia</Selo> : <Selo tom="neutro">Inativo</Selo>;
}
const valorDe = (a: LinhaAtleta) => (a.valorCents === 0 ? "Bolsa" : formatCents(a.valorCents));

function Contato({ atleta: a }: { atleta: LinhaAtleta }) {
  const meio = a.contato.telefone ? formatarTelefone(a.contato.telefone) : a.contato.email;
  return (
    <>
      <span className="block truncate">{meio ?? "Sem contato"}</span>
      {a.contato.nome && <span className="block truncate text-[13px]">{a.contato.nome}, responsável</span>}
    </>
  );
}

export function AtletasLista({ atletas, abaInicial }: { atletas: LinhaAtleta[]; abaInicial: Aba }) {
  const [aba, setAba] = useState<Aba>(abaInicial);
  const [texto, setTexto] = useState("");
  const [plano, setPlano] = useState("");
  const planos = useMemo(() => [...new Set(atletas.map((a) => a.plano))].sort(), [atletas]);
  const filtrados = useMemo(() => {
    const termo = normalizarNome(texto);
    return atletas.filter(
      (a) =>
        (!plano || a.plano === plano) &&
        (!termo || normalizarNome(a.nome).includes(termo) || normalizarNome(a.contato.nome ?? "").includes(termo))
    );
  }, [atletas, texto, plano]);
  const visiveis = filtrados.filter((a) => estaNaAba(a, aba));
  const linkNome =
    "font-semibold after:absolute after:inset-0 hover:text-forest-500 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-forest-500";
  // Quem veio completar cadastro vai direto pro formulário.
  const destino = (a: LinhaAtleta) => `/admin/atletas/${a.id}${aba === "incompletos" ? "/editar" : ""}`;

  return (
    <section aria-label="Atletas" className={cartao}>
      <AbasFiltro
        rotulo="Situação do cadastro"
        valor={aba}
        aoMudar={setAba}
        opcoes={ABAS.map((a) => ({ ...a, total: filtrados.filter((x) => estaNaAba(x, a.valor)).length }))}
      />
      <div className="flex flex-wrap gap-2.5 border-b border-painel-linha px-4 py-3.5 sm:px-5">
        <CampoBusca rotulo="Buscar atleta ou responsável" exemplo="Buscar" valor={texto} aoMudar={setTexto} />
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
          <EstadoVazio
            icone="certo"
            titulo={aba === "incompletos" ? "Todos os cadastros estão completos." : "Nenhum atleta aqui."}
          />
        )
      ) : (
        <>
          <table className="hidden w-full table-fixed text-[15px] md:table">
            <thead>
              <tr className="border-b border-painel-linha bg-painel-fundo/60 text-left text-[13px] text-painel-suave">
                <th scope="col" className="py-2.5 pl-5 pr-3 font-semibold">Atleta</th>
                {aba === "incompletos" ? (
                  <th scope="col" className="w-[55%] py-2.5 pl-3 pr-5 font-semibold">Falta no cadastro</th>
                ) : (
                  <>
                    <th scope="col" className="w-[30%] px-3 py-2.5 font-semibold">Contato</th>
                    <th scope="col" className="w-32 px-3 py-2.5 text-right font-semibold">Mensalidade</th>
                    <th scope="col" className="w-40 py-2.5 pl-6 pr-5 font-semibold">Situação</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e9edea]">
              {visiveis.map((a) => (
                <tr key={a.id} className="relative transition-colors hover:bg-painel-fundo/70">
                  <th scope="row" className="py-3 pl-5 pr-3 text-left font-normal">
                    <Link href={destino(a)} className={`break-words ${linkNome}`}>
                      {a.nome}
                    </Link>
                    <span className="block text-[13px] text-painel-suave">
                      {a.plano}
                      {a.menor && ", menor de idade"}
                    </span>
                  </th>
                  {aba === "incompletos" ? (
                    <td className="py-3 pl-3 pr-5 text-[#7a4300] first-letter:uppercase">{a.falta}</td>
                  ) : (
                    <>
                      <td className="px-3 py-3 text-painel-suave">
                        <Contato atleta={a} />
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {valorDe(a)}
                        {a.valorEspecial && a.valorCents > 0 && (
                          <span className="block text-[13px] text-painel-suave">Especial</span>
                        )}
                      </td>
                      <td className="py-3 pl-6 pr-5">
                        <SituacaoAtleta atleta={a} />
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>

          <ul className="divide-y divide-painel-linha md:hidden">
            {visiveis.map((a) => (
              <li key={a.id} className="relative px-4 py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <Link href={destino(a)} className={`min-w-0 break-words ${linkNome}`}>
                    {a.nome}
                  </Link>
                  {aba !== "incompletos" && <SituacaoAtleta atleta={a} />}
                </div>
                <p className="mt-0.5 text-[13px] text-painel-suave">
                  {a.plano}, {valorDe(a)}
                </p>
                {aba === "incompletos" && <p className="mt-1 text-sm text-[#7a4300]">Falta {a.falta}</p>}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
