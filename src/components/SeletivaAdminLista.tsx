"use client";

import { useEffect, useMemo, useState } from "react";
import { formatCents, formatDataHora } from "@/lib/format";
import {
  normalizarNome,
  type AtletaSeletiva,
  type StatusAtleta,
} from "@/lib/seletivaAtletas";
import { AdminDeleteButton } from "@/components/AdminDeleteButton";

type FiltroStatus = "todos" | StatusAtleta;

const STATUS_LABELS: Record<string, string> = {
  pendente: "Aguardando pagamento",
  pago: "Pago",
  recusado: "Recusado",
};

const ORDENS = {
  recentes: { rotulo: "Inscrição: mais recentes", valor: (a: AtletaSeletiva) => -Date.parse(a.principal.criadoEm) },
  antigas: { rotulo: "Inscrição: mais antigas", valor: (a: AtletaSeletiva) => Date.parse(a.principal.criadoEm) },
  "idade-menor": { rotulo: "Idade: mais novos", valor: (a: AtletaSeletiva) => a.idade },
  "idade-maior": { rotulo: "Idade: mais velhos", valor: (a: AtletaSeletiva) => -a.idade },
  "altura-maior": { rotulo: "Altura: maiores", valor: (a: AtletaSeletiva) => -a.principal.alturaCm },
  "altura-menor": { rotulo: "Altura: menores", valor: (a: AtletaSeletiva) => a.principal.alturaCm },
  "peso-maior": { rotulo: "Peso: mais pesados", valor: (a: AtletaSeletiva) => -a.principal.pesoKg },
  "peso-menor": { rotulo: "Peso: mais leves", valor: (a: AtletaSeletiva) => a.principal.pesoKg },
} as const;

type Ordem = keyof typeof ORDENS;

const FILTROS: { valor: FiltroStatus; label: string }[] = [
  { valor: "todos", label: "Todos" },
  { valor: "pago", label: "Pagos" },
  { valor: "pendente", label: "Aguardando" },
  { valor: "recusado", label: "Recusados" },
];

function combinaComBusca(atleta: AtletaSeletiva, termo: string) {
  if (!termo) return true;
  const texto = normalizarNome(termo);
  const digitos = termo.replace(/\D/g, "");
  return atleta.tentativas.some(
    (t) =>
      normalizarNome(t.nomeCompleto).includes(texto) ||
      t.email.toLowerCase().includes(texto) ||
      (digitos.length >= 3 && t.telefone.replace(/\D/g, "").includes(digitos))
  );
}

export function SeletivaAdminLista({
  atletas,
  statusInicial,
  buscaInicial,
  ordemInicial,
}: {
  atletas: AtletaSeletiva[];
  statusInicial: string;
  buscaInicial: string;
  ordemInicial: string;
}) {
  const [status, setStatus] = useState<FiltroStatus>(
    FILTROS.some((f) => f.valor === statusInicial) ? (statusInicial as FiltroStatus) : "todos"
  );
  const [texto, setTexto] = useState(buscaInicial);
  const [busca, setBusca] = useState(buscaInicial);
  const [ordem, setOrdem] = useState<Ordem>(
    ordemInicial in ORDENS ? (ordemInicial as Ordem) : "recentes"
  );

  useEffect(() => {
    const t = setTimeout(() => setBusca(texto.trim()), 250);
    return () => clearTimeout(t);
  }, [texto]);

  // Mantém filtros na URL pra dar pra compartilhar ou voltar pra mesma visão.
  useEffect(() => {
    const params = new URLSearchParams();
    if (status !== "todos") params.set("status", status);
    if (busca) params.set("q", busca);
    if (ordem !== "recentes") params.set("ordem", ordem);
    const qs = params.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }, [status, busca, ordem]);

  const contagem = useMemo(
    () => ({
      todos: atletas.length,
      pago: atletas.filter((a) => a.status === "pago").length,
      pendente: atletas.filter((a) => a.status === "pendente").length,
      recusado: atletas.filter((a) => a.status === "recusado").length,
    }),
    [atletas]
  );

  const visiveis = useMemo(() => {
    const valor = ORDENS[ordem].valor;
    return atletas
      .filter((a) => status === "todos" || a.status === status)
      .filter((a) => combinaComBusca(a, busca))
      .sort((a, b) => valor(a) - valor(b));
  }, [atletas, status, busca, ordem]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filtrar por status">
        {FILTROS.map((f) => {
          const ativo = status === f.valor;
          return (
            <button
              key={f.valor}
              type="button"
              onClick={() => setStatus(f.valor)}
              aria-pressed={ativo}
              className={`inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 focus-visible:ring-offset-2 ${
                ativo
                  ? "border-forest-700 bg-forest-700 text-white"
                  : "border-slate-300 text-slate-600 hover:border-forest-400"
              }`}
            >
              {f.label}
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
                  ativo ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                }`}
              >
                {contagem[f.valor]}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor="busca-seletiva" className="mb-1 block text-sm font-medium text-ink">
            Buscar atleta
          </label>
          <div className="relative">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              id="busca-seletiva"
              type="search"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Nome, e-mail ou telefone"
              className="min-h-11 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20"
            />
          </div>
        </div>
        <div>
          <label htmlFor="ordem-seletiva" className="mb-1 block text-sm font-medium text-ink">
            Ordenar por
          </label>
          <select
            id="ordem-seletiva"
            value={ordem}
            onChange={(e) => setOrdem(e.target.value as Ordem)}
            className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20 sm:w-56"
          >
            {Object.entries(ORDENS).map(([chave, o]) => (
              <option key={chave} value={chave}>
                {o.rotulo}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p className="sr-only" role="status" aria-atomic="true">
        {visiveis.length} {visiveis.length === 1 ? "atleta encontrado" : "atletas encontrados"}
      </p>

      {visiveis.length === 0 ? (
        <EstadoVazio
          busca={busca}
          status={status}
          aoLimparBusca={() => {
            setTexto("");
            setBusca("");
          }}
          aoVerTodos={() => setStatus("todos")}
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500">
                <th className="p-3">Nome</th>
                <th className="p-3">Contato</th>
                <th className="p-3">Nascimento</th>
                <th className="p-3">Altura/Peso</th>
                <th className="p-3">Cidade</th>
                <th className="p-3">Já conhece?</th>
                <th className="p-3">Pratica esporte</th>
                <th className="p-3">Indicação</th>
                <th className="p-3">Inscrito em</th>
                <th className="p-3">Status</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {visiveis.map(({ principal: i, tentativas, status: statusAtleta }) => (
                <tr key={i.id} className="border-b border-slate-100 align-top">
                  <td className="p-3 font-medium">
                    {i.nomeCompleto}
                    {tentativas.length > 1 && (
                      <details className="mt-1 font-normal">
                        <summary className="cursor-pointer text-xs text-forest-700">
                          +{tentativas.length - 1}{" "}
                          {tentativas.length === 2 ? "tentativa" : "tentativas"}
                        </summary>
                        <ul className="mt-1 space-y-0.5 text-xs text-slate-500">
                          {tentativas
                            .filter((t) => t.id !== i.id)
                            .map((t) => (
                              <li key={t.id}>
                                {formatDataHora(new Date(t.criadoEm))} ·{" "}
                                {STATUS_LABELS[t.statusPagamento] ?? t.statusPagamento}
                              </li>
                            ))}
                        </ul>
                      </details>
                    )}
                  </td>
                  <td className="p-3 text-slate-500">
                    {i.email}
                    <br />
                    {i.telefone}
                  </td>
                  <td className="p-3 text-slate-500">
                    {new Date(i.dataNascimento).toLocaleDateString("pt-BR", { timeZone: "UTC" })}
                  </td>
                  <td className="p-3 text-slate-500">
                    {i.alturaCm}cm / {i.pesoKg}kg
                  </td>
                  <td className="p-3 text-slate-500">{i.cidade}</td>
                  <td className="p-3 text-slate-500">
                    {i.conheceFutebolAmericano ? "Sim" : "Não"}
                  </td>
                  <td className="p-3 text-slate-500">
                    {i.praticaEsporte ? (
                      <>
                        {i.qualEsporte || "Sim"}
                        {i.tempoPratica ? ` · ${i.tempoPratica}` : ""}
                      </>
                    ) : (
                      "Não"
                    )}
                  </td>
                  <td className="p-3 text-slate-500">
                    {i.indicadoPorAtleta ? i.nomeIndicacao || "Sim" : "Não"}
                  </td>
                  <td className="p-3 text-slate-500">{formatDataHora(new Date(i.criadoEm))}</td>
                  <td className="p-3">
                    <span
                      className={`rounded-full px-2 py-1 text-xs ${
                        statusAtleta === "pago"
                          ? "bg-pitch-50 text-forest-700"
                          : statusAtleta === "recusado"
                            ? "bg-red-50 text-red-600"
                            : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {STATUS_LABELS[statusAtleta] ?? statusAtleta}
                    </span>
                    <p className="mt-1 text-xs text-slate-500">{formatCents(i.valorCents)}</p>
                  </td>
                  <td className="p-3 text-right">
                    {statusAtleta !== "pago" && (
                      <AdminDeleteButton
                        url={`/api/admin/seletiva/${i.id}`}
                        confirmMessage={`Excluir a inscrição de "${i.nomeCompleto}"? Essa inscrição ainda não está paga.`}
                      />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function EstadoVazio({
  busca,
  status,
  aoLimparBusca,
  aoVerTodos,
}: {
  busca: string;
  status: FiltroStatus;
  aoLimparBusca: () => void;
  aoVerTodos: () => void;
}) {
  const botao =
    "min-h-11 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-forest-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500";
  return (
    <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center">
      {busca ? (
        <>
          <p className="font-medium text-ink">Nenhum atleta encontrado para &ldquo;{busca}&rdquo;.</p>
          <p className="mt-1 text-sm text-slate-500">
            Confira a grafia, tente só o primeiro nome ou os últimos dígitos do telefone.
          </p>
        </>
      ) : (
        <>
          <p className="font-medium text-ink">
            Nenhum atleta com status &ldquo;{FILTROS.find((f) => f.valor === status)?.label}&rdquo;.
          </p>
          <p className="mt-1 text-sm text-slate-500">Os outros status continuam disponíveis.</p>
        </>
      )}
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {busca && (
          <button type="button" onClick={aoLimparBusca} className={botao}>
            Limpar busca
          </button>
        )}
        {status !== "todos" && (
          <button type="button" onClick={aoVerTodos} className={botao}>
            Ver todos os status
          </button>
        )}
      </div>
    </div>
  );
}
