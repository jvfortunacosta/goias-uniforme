"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { formatCents } from "@/lib/format";
import { formatarCpf, formatarTelefone, linkWhatsApp } from "@/lib/contato";
import { ORDEM_TAMANHOS } from "@/lib/constants";
import {
  codigoPedido,
  descricaoItem,
  nomeExibicao,
  numeroPedido,
  ROTULO_OPERACIONAL,
  rotuloEtapa,
  rotuloPagamento,
  statusCompra,
  textoPersonalizacao,
  type CompraAgrupada,
  type Etapa,
  type PedidoSerializado,
  type StatusOperacional,
} from "@/lib/pedidosAgrupados";
import { ChipsFiltro, Selo } from "@/components/ChipsFiltro";
import { ItemPainel, PainelLateral, SecaoPainel } from "@/components/PainelLateral";

type Aba = Etapa | "todos" | "arquivados";
type Ordem = "antigos" | "recentes";

const ABAS: { valor: Aba; label: string }[] = [
  { valor: "a_produzir", label: "A produzir" },
  { valor: "em_producao", label: "Em produção" },
  { valor: "pronto", label: "Pronto" },
  { valor: "entregue", label: "Enviado/Retirado" },
  { valor: "aguardando_pagamento", label: "Aguardando pagamento" },
  { valor: "cancelado", label: "Cancelados" },
  { valor: "todos", label: "Todos" },
  { valor: "arquivados", label: "Arquivados" },
];

const ABA_PADRAO: Aba = "a_produzir";

const dataHoraCurta = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});
const formatarDataHora = (iso: string) => dataHoraCurta.format(new Date(iso));

const botaoPrimario =
  "inline-flex min-h-11 items-center justify-center rounded-md bg-forest-700 px-4 text-sm font-semibold text-white hover:bg-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";
const botaoSecundario =
  "inline-flex min-h-11 items-center justify-center rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-forest-700 hover:border-forest-400 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 disabled:cursor-not-allowed disabled:opacity-50";
const campo =
  "min-h-11 w-full rounded-lg border border-slate-400 bg-white px-3 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20";

function normalizar(texto: string) {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

function combinaComBusca(compra: CompraAgrupada, termo: string) {
  if (!termo) return true;
  const t = normalizar(termo).replace(/^#/, "");
  const digitos = termo.replace(/\D/g, "");
  return compra.tentativas.some(
    (p) =>
      normalizar(p.clienteNome).includes(t) ||
      p.clienteEmail.toLowerCase().includes(t) ||
      codigoPedido(p.id).toLowerCase().includes(t) ||
      (digitos.length > 0 && digitos.length <= 4 && String(p.numero) === String(Number(digitos))) ||
      (digitos.length >= 3 &&
        (p.clienteTelefone.replace(/\D/g, "").includes(digitos) ||
          p.clienteCpf.replace(/\D/g, "").includes(digitos)))
  );
}

function estaNaAba(compra: CompraAgrupada, aba: Aba) {
  if (aba === "arquivados") return compra.arquivada;
  if (compra.arquivada) return false;
  return aba === "todos" || compra.etapa === aba;
}

function tomDaCompra(compra: CompraAgrupada) {
  if (compra.arquivada) return "neutro" as const;
  return (
    {
      a_produzir: "alerta",
      em_producao: "info",
      pronto: "sucesso",
      entregue: "neutro",
      aguardando_pagamento: "neutro",
      cancelado: compra.motivoCancelamento === "recusado" ? "erro" : "neutro",
    } as const
  )[compra.etapa];
}

function SeloCompra({ compra }: { compra: CompraAgrupada }) {
  return <Selo tom={tomDaCompra(compra)}>{compra.arquivada ? "Arquivado" : rotuloEtapa(compra)}</Selo>;
}

function IconeAlerta({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
      <path d="M12 9v4M12 17h.01" />
    </svg>
  );
}

/** Aviso de conferência enquanto o pedido ainda não foi produzido. */
function precisaConferir(compra: CompraAgrupada) {
  return compra.divergentes.length > 0 && !compra.arquivada && compra.etapa === "a_produzir";
}

/** Itens do card: "Regata Flag G Verde" e a personalização em destaque. */
function ListaItens({ itens }: { itens: PedidoSerializado["itens"] }) {
  return (
    <ul className="space-y-0.5">
      {itens.map((item) => {
        const personalizacao = textoPersonalizacao(item);
        return (
          <li key={item.id} className="text-slate-700">
            {[item.nomeProduto, item.tamanho, item.cor].filter(Boolean).join(" ")}
            {personalizacao && (
              <>
                {" · "}
                <span className="font-semibold tracking-wide text-forest-800">{personalizacao}</span>
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function PedidosAdminLista({
  compras,
  abaInicial,
  buscaInicial,
  pedidoInicial,
}: {
  compras: CompraAgrupada[];
  abaInicial: string;
  buscaInicial: string;
  pedidoInicial: string;
}) {
  const router = useRouter();
  const [aba, setAba] = useState<Aba>(
    ABAS.some((a) => a.valor === abaInicial) ? (abaInicial as Aba) : ABA_PADRAO
  );
  const [texto, setTexto] = useState(buscaInicial);
  const [busca, setBusca] = useState(buscaInicial);
  const [produto, setProduto] = useState("");
  const [tamanho, setTamanho] = useState("");
  const [ordem, setOrdem] = useState<Ordem>("antigos");
  const [selecionados, setSelecionados] = useState<Set<string>>(() => new Set());
  const [movendo, setMovendo] = useState(false);
  const [avisoLote, setAvisoLote] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [aberta, setAberta] = useState<CompraAgrupada | null>(
    () => compras.find((c) => c.tentativas.some((p) => p.id === pedidoInicial)) ?? null
  );

  useEffect(() => {
    const t = setTimeout(() => setBusca(texto.trim()), 250);
    return () => clearTimeout(t);
  }, [texto]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (aba !== ABA_PADRAO) params.set("aba", aba);
    if (busca) params.set("q", busca);
    if (aberta) params.set("pedido", aberta.principal.id);
    const qs = params.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }, [aba, busca, aberta]);

  // Mantém o painel com os dados mais novos depois de um router.refresh().
  useEffect(() => {
    setAberta((atual) =>
      atual ? (compras.find((c) => c.principal.id === atual.principal.id) ?? null) : null
    );
  }, [compras]);

  function trocarAba(nova: Aba) {
    setAba(nova);
    setSelecionados(new Set());
    setAvisoLote(null);
  }

  const opcoesProduto = useMemo(
    () => [...new Set(compras.flatMap((c) => c.principal.itens.map((i) => i.nomeProduto)))].sort(),
    [compras]
  );
  const opcoesTamanho = useMemo(() => {
    const ordem = ORDEM_TAMANHOS as readonly string[];
    const posicao = (t: string) => (ordem.includes(t) ? ordem.indexOf(t) : 999);
    return [
      ...new Set(compras.flatMap((c) => c.principal.itens.map((i) => i.tamanho).filter((t): t is string => !!t))),
    ].sort((a, b) => posicao(a) - posicao(b));
  }, [compras]);

  // Busca, produto e tamanho valem pra todas as abas; a contagem de cada aba
  // mostra onde estão os resultados.
  const filtradas = useMemo(
    () =>
      compras.filter(
        (c) =>
          combinaComBusca(c, busca) &&
          (!produto && !tamanho
            ? true
            : c.principal.itens.some(
                (i) => (!produto || i.nomeProduto === produto) && (!tamanho || i.tamanho === tamanho)
              ))
      ),
    [compras, busca, produto, tamanho]
  );

  const contagem = useMemo(() => {
    const total = {} as Record<Aba, number>;
    for (const { valor } of ABAS) total[valor] = filtradas.filter((c) => estaNaAba(c, valor)).length;
    return total;
  }, [filtradas]);

  const visiveis = useMemo(
    () =>
      filtradas
        .filter((c) => estaNaAba(c, aba))
        .sort((a, b) => {
          const diferenca = a.principal.dataCriacao.localeCompare(b.principal.dataCriacao);
          return ordem === "antigos" ? diferenca : -diferenca;
        }),
    [filtradas, aba, ordem]
  );

  const selecionaveis = visiveis.filter((c) => c.status === "pago" && !c.arquivada);
  const marcadas = selecionaveis.filter((c) => selecionados.has(c.principal.id));
  const todasMarcadas = selecionaveis.length > 0 && marcadas.length === selecionaveis.length;
  const filtrosAtivos = Boolean(busca || produto || tamanho);

  function alternarSelecao(id: string) {
    setSelecionados((atual) => {
      const novo = new Set(atual);
      if (novo.has(id)) novo.delete(id);
      else novo.add(id);
      return novo;
    });
  }

  function alternarTodas() {
    setSelecionados(todasMarcadas ? new Set() : new Set(selecionaveis.map((c) => c.principal.id)));
  }

  async function moverSelecionados(destino: "em_producao" | "pronto") {
    setMovendo(true);
    setAvisoLote(null);
    try {
      const res = await fetch("/api/admin/pedidos/lote", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: marcadas.map((c) => c.principal.id), statusOperacional: destino }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAvisoLote({ tipo: "erro", texto: data.error ?? "Não foi possível mover. Tente novamente." });
        return;
      }
      const rotulo = ROTULO_OPERACIONAL[destino];
      const partes = [
        `${data.atualizados} ${data.atualizados === 1 ? "pedido movido" : "pedidos movidos"} para ${rotulo}.`,
      ];
      if (data.ignorados > 0) {
        partes.push(
          `${data.ignorados} já ${data.ignorados === 1 ? "estava" : "estavam"} nessa etapa ou adiante e não mudou.`
        );
      }
      setAvisoLote({ tipo: "ok", texto: partes.join(" ") });
      setSelecionados(new Set());
      router.refresh();
    } catch {
      setAvisoLote({ tipo: "erro", texto: "Falha de conexão. Tente novamente." });
    } finally {
      setMovendo(false);
    }
  }

  const linkFicha = `/admin/pedidos/ficha?n=${marcadas.map((c) => c.principal.numero).join(",")}`;

  return (
    <div>
      <ChipsFiltro
        rotulo="Etapa do pedido"
        valor={aba}
        aoMudar={trocarAba}
        opcoes={ABAS.filter((a) => a.valor !== "arquivados" || contagem.arquivados > 0 || aba === "arquivados").map(
          (a) => ({ ...a, total: contagem[a.valor] })
        )}
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
        <div className="sm:col-span-2 lg:col-span-1">
          <label htmlFor="busca-pedidos" className="mb-1 block text-sm font-medium text-ink">
            Buscar pedido
          </label>
          <input
            id="busca-pedidos"
            type="search"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Cliente, e-mail, telefone, CPF ou número"
            className={campo}
          />
        </div>
        <div>
          <label htmlFor="filtro-produto" className="mb-1 block text-sm font-medium text-ink">
            Produto
          </label>
          <select id="filtro-produto" value={produto} onChange={(e) => setProduto(e.target.value)} className={campo}>
            <option value="">Todos</option>
            {opcoesProduto.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="filtro-tamanho" className="mb-1 block text-sm font-medium text-ink">
            Tamanho
          </label>
          <select id="filtro-tamanho" value={tamanho} onChange={(e) => setTamanho(e.target.value)} className={campo}>
            <option value="">Todos</option>
            {opcoesTamanho.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="ordem-pedidos" className="mb-1 block text-sm font-medium text-ink">
            Ordem
          </label>
          <select id="ordem-pedidos" value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)} className={campo}>
            <option value="antigos">Mais antigos primeiro</option>
            <option value="recentes">Mais recentes primeiro</option>
          </select>
        </div>
      </div>

      <p className="sr-only" role="status" aria-atomic="true">
        {visiveis.length} {visiveis.length === 1 ? "pedido encontrado" : "pedidos encontrados"}
      </p>

      {visiveis.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="font-medium text-ink">
            {filtrosAtivos ? "Nenhum pedido com esses filtros nesta etapa." : "Nenhum pedido nesta etapa."}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {filtrosAtivos && contagem.todos > 0
              ? `Há ${contagem.todos} em outras etapas: veja os números nas abas acima.`
              : "As outras etapas continuam nas abas acima."}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {filtrosAtivos && (
              <button
                type="button"
                onClick={() => {
                  setTexto("");
                  setBusca("");
                  setProduto("");
                  setTamanho("");
                }}
                className={botaoSecundario}
              >
                Limpar filtros
              </button>
            )}
            {aba !== "todos" && (
              <button type="button" onClick={() => trocarAba("todos")} className={botaoSecundario}>
                Ver todos
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="hidden rounded-xl border border-slate-200 bg-white shadow-sm lg:block">
            <table className="w-full table-fixed text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-medium text-slate-500">
                  <th scope="col" className="w-12 px-2 py-1">
                    {selecionaveis.length > 0 && (
                      <label className="flex h-11 w-11 cursor-pointer items-center justify-center">
                        <input
                          type="checkbox"
                          checked={todasMarcadas}
                          onChange={alternarTodas}
                          aria-label="Selecionar todos os pedidos pagos desta lista"
                          className="h-4 w-4 accent-forest-700"
                        />
                      </label>
                    )}
                  </th>
                  <th scope="col" className="w-32 px-3 py-3">Pedido</th>
                  <th scope="col" className="w-[22%] px-3 py-3">Cliente</th>
                  <th scope="col" className="px-3 py-3">Itens</th>
                  <th scope="col" className="w-28 px-3 py-3 text-right">Total</th>
                  <th scope="col" className="w-44 px-3 py-3">Etapa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visiveis.map((compra) => {
                  const p = compra.principal;
                  const selecionavel = compra.status === "pago" && !compra.arquivada;
                  const marcada = selecionados.has(p.id);
                  return (
                    <tr
                      key={p.id}
                      onClick={() => setAberta(compra)}
                      className={`cursor-pointer align-top transition-colors hover:bg-slate-50 ${marcada ? "bg-forest-50/60" : ""}`}
                    >
                      <td className="px-2 py-1" onClick={(e) => e.stopPropagation()}>
                        {selecionavel && (
                          <label className="flex h-11 w-11 cursor-pointer items-center justify-center">
                            <input
                              type="checkbox"
                              checked={marcada}
                              onChange={() => alternarSelecao(p.id)}
                              aria-label={`Selecionar pedido ${numeroPedido(p.numero)}`}
                              className="h-4 w-4 accent-forest-700"
                            />
                          </label>
                        )}
                      </td>
                      <td className="px-3 py-3 tabular-nums">
                        <span className="font-semibold text-ink">{numeroPedido(p.numero)}</span>
                        <span className="block text-xs text-slate-500">{formatarDataHora(p.dataCriacao)}</span>
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setAberta(compra);
                          }}
                          className="line-clamp-2 max-w-full break-words rounded text-left font-medium text-ink hover:text-forest-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
                        >
                          {nomeExibicao(p.clienteNome)}
                        </button>
                        <span className="block truncate text-xs text-slate-500">
                          {p.enderecoCidade}/{p.enderecoEstado}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <ListaItens itens={p.itens} />
                        {precisaConferir(compra) && (
                          <span className="mt-1 flex items-center gap-1 text-xs font-medium text-amber-800">
                            <IconeAlerta className="h-3.5 w-3.5" /> Conferir itens com o cliente
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-medium tabular-nums text-ink">
                        {formatCents(p.valorTotalCents)}
                      </td>
                      <td className="px-3 py-3">
                        <SeloCompra compra={compra} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ul className="space-y-3 lg:hidden">
            {selecionaveis.length > 0 && (
              <li>
                <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={todasMarcadas}
                    onChange={alternarTodas}
                    className="h-4 w-4 accent-forest-700"
                  />
                  Selecionar todos os pagos desta lista
                </label>
              </li>
            )}
            {visiveis.map((compra) => {
              const p = compra.principal;
              const selecionavel = compra.status === "pago" && !compra.arquivada;
              const marcada = selecionados.has(p.id);
              return (
                <li
                  key={p.id}
                  className={`relative flex gap-2 rounded-lg border bg-white p-4 ${selecionavel ? "pl-2" : ""} ${marcada ? "border-forest-500" : "border-slate-200"}`}
                >
                  {selecionavel && (
                    <label className="relative z-10 -mt-2.5 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center">
                      <input
                        type="checkbox"
                        checked={marcada}
                        onChange={() => alternarSelecao(p.id)}
                        aria-label={`Selecionar pedido ${numeroPedido(p.numero)}`}
                        className="h-4 w-4 accent-forest-700"
                      />
                    </label>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setAberta(compra)}
                        className="min-w-0 truncate text-left font-medium text-ink after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-forest-500"
                      >
                        {nomeExibicao(p.clienteNome)}
                      </button>
                      <div className="shrink-0">
                        <SeloCompra compra={compra} />
                      </div>
                    </div>
                    <div className="mt-1 text-sm">
                      <ListaItens itens={p.itens} />
                    </div>
                    {precisaConferir(compra) && (
                      <p className="mt-1 flex items-center gap-1 text-xs font-medium text-amber-800">
                        <IconeAlerta className="h-3.5 w-3.5" /> Conferir itens com o cliente
                      </p>
                    )}
                    <p className="mt-1 flex justify-between text-sm tabular-nums text-slate-600">
                      <span>
                        <span className="font-semibold text-ink">{numeroPedido(p.numero)}</span> ·{" "}
                        {formatarDataHora(p.dataCriacao)}
                      </span>
                      <span className="font-medium text-ink">{formatCents(p.valorTotalCents)}</span>
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {(marcadas.length > 0 || avisoLote) && (
        <div className="sticky bottom-4 z-20 mt-4 rounded-xl border border-forest-200 bg-white p-3 shadow-lg">
          {marcadas.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-sm font-medium text-ink">
                {marcadas.length} {marcadas.length === 1 ? "selecionado" : "selecionados"}
              </span>
              <button type="button" disabled={movendo} onClick={() => moverSelecionados("em_producao")} className={botaoPrimario}>
                Mover para Em produção
              </button>
              <button type="button" disabled={movendo} onClick={() => moverSelecionados("pronto")} className={botaoSecundario}>
                Marcar como pronto
              </button>
              <a href={linkFicha} target="_blank" rel="noopener noreferrer" className={botaoSecundario}>
                Imprimir ficha de produção
              </a>
              <button
                type="button"
                onClick={() => setSelecionados(new Set())}
                className="inline-flex min-h-11 items-center rounded-md px-3 text-sm text-slate-600 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
              >
                Limpar seleção
              </button>
            </div>
          )}
          <p role="status" className={`text-sm ${avisoLote?.tipo === "erro" ? "text-red-700" : "text-forest-700"} ${avisoLote && marcadas.length > 0 ? "mt-2" : ""}`}>
            {avisoLote?.texto}
          </p>
        </div>
      )}

      <PainelPedido compra={aberta} aoFechar={() => setAberta(null)} />
    </div>
  );
}

function PainelPedido({ compra, aoFechar }: { compra: CompraAgrupada | null; aoFechar: () => void }) {
  const router = useRouter();
  const [arquivando, setArquivando] = useState(false);
  const [erroArquivo, setErroArquivo] = useState<string | null>(null);
  const p = compra?.principal;

  useEffect(() => setErroArquivo(null), [p?.id]);

  async function alternarArquivo() {
    if (!compra || !p) return;
    if (
      !compra.arquivada &&
      !window.confirm(
        `Arquivar o pedido ${numeroPedido(p.numero)}? Ele sai das listas, das contagens e do resumo de produção. Dá para desfazer na aba Arquivados.`
      )
    ) {
      return;
    }
    setArquivando(true);
    setErroArquivo(null);
    try {
      const res = await fetch("/api/admin/pedidos/arquivar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: compra.tentativas.map((t) => t.id), arquivar: !compra.arquivada }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setErroArquivo(data.error ?? "Não foi possível salvar. Tente novamente.");
        return;
      }
      router.refresh();
    } catch {
      setErroArquivo("Falha de conexão. Tente novamente.");
    } finally {
      setArquivando(false);
    }
  }

  const assuntoWhatsApp = p
    ? compra?.etapa === "aguardando_pagamento"
      ? `sobre o seu pedido #${codigoPedido(p.id)}, que ficou aguardando pagamento`
      : `sobre o seu pedido #${codigoPedido(p.id)}`
    : "";
  const whatsapp = p ? linkWhatsApp(p.clienteTelefone, p.clienteNome, assuntoWhatsApp) : null;
  const whatsappConferir = p
    ? linkWhatsApp(
        p.clienteTelefone,
        p.clienteNome,
        `sobre o seu pedido #${codigoPedido(p.id)}: queria confirmar os itens antes de mandar para a produção`
      )
    : null;

  return (
    <PainelLateral
      aberto={compra !== null}
      aoFechar={aoFechar}
      titulo={p ? `Pedido ${numeroPedido(p.numero)}` : ""}
      cabecalho={
        compra &&
        p && (
          <>
            <SeloCompra compra={compra} />
            <span className="font-medium text-ink">{formatCents(p.valorTotalCents)}</span>
            <span className="text-xs text-slate-500">código do cliente #{codigoPedido(p.id)}</span>
          </>
        )
      }
    >
      {compra && p && (
        <>
          {compra.arquivada && (
            <p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-slate-700">
              Arquivado{p.arquivadoEm ? ` em ${formatarDataHora(p.arquivadoEm)}` : ""}. Não entra nas contagens nem no
              resumo de produção.
            </p>
          )}

          {compra.divergentes.length > 0 && !compra.arquivada && (
            <div role="note" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-900">
              <p className="flex items-center gap-2 font-semibold">
                <IconeAlerta /> Confira com o cliente antes de produzir
              </p>
              <p className="mt-1">
                Pouco antes de pagar, ele fez {compra.divergentes.length === 1 ? "uma tentativa" : "tentativas"} com
                itens diferentes dos que foram pagos:
              </p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {compra.divergentes.map((t) => (
                  <li key={t.id}>
                    {numeroPedido(t.numero)} em {formatarDataHora(t.dataCriacao)}:{" "}
                    <strong>{t.itens.map(descricaoItem).join("; ")}</strong>
                  </li>
                ))}
              </ul>
              {whatsappConferir && (
                <a
                  href={whatsappConferir}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex min-h-11 items-center font-medium text-amber-900 underline underline-offset-2"
                >
                  Perguntar no WhatsApp
                </a>
              )}
            </div>
          )}

          <SecaoPainel titulo={`Itens (${p.itens.length})`} lista>
            <ul className="space-y-2">
              {p.itens.map((item) => {
                const nome = item.nomePersonalizado?.trim().toUpperCase();
                const numero = item.numeroPersonalizado?.trim();
                return (
                  <li key={item.id} className="rounded-lg border border-slate-200 p-3">
                    <div className="flex justify-between gap-3">
                      <span className="font-semibold text-ink">{item.nomeProduto}</span>
                      <span className="tabular-nums text-slate-600">{formatCents(item.precoUnitarioCents)}</span>
                    </div>
                    <p className="mt-0.5 text-slate-700">
                      Tamanho <strong className="text-ink">{item.tamanho ?? "-"}</strong>
                      {" · "}Cor{" "}
                      {item.cor ? <strong className="text-ink">{item.cor}</strong> : <strong className="text-amber-800">não informada</strong>}
                    </p>
                    {nome || numero ? (
                      <dl className="mt-2 flex flex-wrap items-end gap-x-6 gap-y-1 rounded-md bg-forest-50 px-3 py-2">
                        <div>
                          <dt className="text-xs font-medium uppercase tracking-wide text-forest-700">Nome</dt>
                          <dd className={nome ? "font-display text-2xl leading-tight tracking-wide text-forest-800" : "font-medium text-amber-800"}>
                            {nome || "Falta o nome"}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs font-medium uppercase tracking-wide text-forest-700">Número</dt>
                          <dd className={numero ? "font-display text-2xl leading-tight tabular-nums text-forest-800" : "font-medium text-amber-800"}>
                            {numero || "Falta o número"}
                          </dd>
                        </div>
                      </dl>
                    ) : (
                      <p className="mt-1 text-xs text-slate-500">Sem personalização</p>
                    )}
                  </li>
                );
              })}
            </ul>
          </SecaoPainel>

          <SecaoPainel titulo="Entrega">
            <ItemPainel rotulo="Envio">
              {p.freteServico ?? "Não informado"}
              {p.fretePrazoDias ? <span className="block text-xs text-slate-500">{p.fretePrazoDias} dias úteis</span> : null}
            </ItemPainel>
            <ItemPainel rotulo="Endereço">
              {p.enderecoLogradouro}, {p.enderecoNumero}
              {p.enderecoComplemento ? ` (${p.enderecoComplemento})` : ""}
              <span className="block">
                {p.enderecoBairro}, {p.enderecoCidade}/{p.enderecoEstado}
              </span>
              <span className="block tabular-nums">CEP {p.enderecoCep}</span>
            </ItemPainel>
          </SecaoPainel>

          {compra.status === "pago" && !compra.arquivada && <AndamentoPedido pedido={p} />}

          <SecaoPainel titulo="Cliente">
            <ItemPainel rotulo="Nome">{nomeExibicao(p.clienteNome)}</ItemPainel>
            <ItemPainel rotulo="CPF">{formatarCpf(p.clienteCpf)}</ItemPainel>
            <ItemPainel rotulo="E-mail">
              <a href={`mailto:${p.clienteEmail}`} className="break-all text-forest-700 underline-offset-2 hover:underline">
                {p.clienteEmail}
              </a>
            </ItemPainel>
            <ItemPainel rotulo="Telefone">
              <a href={`tel:${p.clienteTelefone.replace(/\D/g, "")}`} className="text-forest-700 underline-offset-2 hover:underline">
                {formatarTelefone(p.clienteTelefone)}
              </a>
            </ItemPainel>
            {whatsapp && (
              <div className="pt-2">
                <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={botaoSecundario}>
                  WhatsApp
                </a>
              </div>
            )}
          </SecaoPainel>

          <SecaoPainel titulo="Pagamento">
            <ItemPainel rotulo="Forma">{rotuloPagamento(p)}</ItemPainel>
            {p.dataPagamento && <ItemPainel rotulo="Pago em">{formatarDataHora(p.dataPagamento)}</ItemPainel>}
            <ItemPainel rotulo="Itens">{formatCents(p.itensCents)}</ItemPainel>
            <ItemPainel rotulo="Frete">{formatCents(p.freteCents)}</ItemPainel>
            <ItemPainel rotulo="Total">
              <strong>{formatCents(p.valorTotalCents)}</strong>
            </ItemPainel>
            {p.mercadopagoPaymentId && <ItemPainel rotulo="Mercado Pago">{p.mercadopagoPaymentId}</ItemPainel>}
          </SecaoPainel>

          {compra.tentativas.length > 1 && (
            <SecaoPainel titulo={`Tentativas de pagamento (${compra.tentativas.length})`} lista>
              <ul className="space-y-2">
                {compra.tentativas.map((t) => (
                  <li key={t.id} className="rounded-md bg-slate-50 px-3 py-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="tabular-nums text-slate-700">
                        {numeroPedido(t.numero)} · {formatarDataHora(t.dataCriacao)}
                      </span>
                      <Selo tom={{ pago: "sucesso", pendente: "neutro", recusado: "erro" }[statusCompra(t.statusPedido)] as "sucesso" | "neutro" | "erro"}>
                        {{ pago: "Pago", pendente: "Não pago", recusado: "Recusado" }[statusCompra(t.statusPedido)]}
                      </Selo>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {rotuloPagamento(t)}
                      {t.mercadopagoPaymentId ? ` · MP ${t.mercadopagoPaymentId}` : ""}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">{t.itens.map(descricaoItem).join("; ")}</p>
                  </li>
                ))}
              </ul>
            </SecaoPainel>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <a
              href={`/pedido/${p.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center text-sm font-medium text-forest-700 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
            >
              Ver como o cliente vê
            </a>
            <button type="button" onClick={alternarArquivo} disabled={arquivando} className={botaoSecundario}>
              {arquivando ? "Salvando..." : compra.arquivada ? "Desarquivar" : "Arquivar pedido"}
            </button>
          </div>
          {erroArquivo && (
            <p role="alert" className="text-sm text-red-700">
              {erroArquivo}
            </p>
          )}
        </>
      )}
    </PainelLateral>
  );
}

const PASSOS = ["Pago", "Em produção", "Pronto", "Enviado ou retirado"];

function passoAtual(status: StatusOperacional | null) {
  if (status === "enviado" || status === "retirado") return 3;
  if (status === "pronto") return 2;
  if (status === "em_producao") return 1;
  return 0;
}

/** Etapa pra onde o "Desfazer" volta. undefined: não há o que desfazer. */
function etapaAnterior(status: StatusOperacional | null): StatusOperacional | null | undefined {
  if (status === "em_producao") return null;
  if (status === "pronto") return "em_producao";
  if (status === "enviado" || status === "retirado") return "pronto";
  return undefined;
}

// Um botão só com a próxima ação, que já salva. O rastreio é pedido na hora de
// marcar como enviado, e dali sai a mensagem pronta pro WhatsApp do cliente.
function AndamentoPedido({ pedido }: { pedido: PedidoSerializado }) {
  const router = useRouter();
  const atual = (pedido.statusOperacional as StatusOperacional | null) ?? null;
  const [rastreio, setRastreio] = useState(pedido.codigoRastreio ?? "");
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  useEffect(() => setAviso(null), [pedido.id]);
  useEffect(() => setRastreio(pedido.codigoRastreio ?? ""), [pedido.id, pedido.codigoRastreio]);

  async function salvar(statusOperacional: StatusOperacional | null, mensagem: string) {
    setSalvando(true);
    setAviso(null);
    try {
      const res = await fetch(`/api/admin/pedidos/${pedido.id}/andamento`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          statusOperacional,
          codigoRastreio: statusOperacional === "enviado" ? rastreio.trim() || null : null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAviso({ tipo: "erro", texto: data.error ?? "Não foi possível salvar. Tente novamente." });
        return;
      }
      setAviso({ tipo: "ok", texto: mensagem });
      router.refresh();
    } catch {
      setAviso({ tipo: "erro", texto: "Falha de conexão. Tente novamente." });
    } finally {
      setSalvando(false);
    }
  }

  const passo = passoAtual(atual);
  const anterior = etapaAnterior(atual);
  const campoRastreio = (
    <>
      <label htmlFor={`rastreio-${pedido.id}`} className="mb-1 block text-sm font-medium text-ink">
        Código de rastreio
      </label>
      <input
        id={`rastreio-${pedido.id}`}
        value={rastreio}
        onChange={(e) => setRastreio(e.target.value)}
        placeholder="Ex.: AA123456789BR"
        autoComplete="off"
        className={`${campo} uppercase`}
      />
    </>
  );
  const avisoEnvio =
    atual === "enviado"
      ? linkWhatsApp(
          pedido.clienteTelefone,
          pedido.clienteNome,
          `seu pedido #${codigoPedido(pedido.id)} foi enviado${pedido.freteServico ? ` por ${pedido.freteServico}` : ""}${
            pedido.codigoRastreio ? `. Código de rastreio: ${pedido.codigoRastreio}` : ""
          }`
        )
      : null;

  return (
    <SecaoPainel titulo="Andamento" lista>
      <ol className="mb-4 grid grid-cols-4 gap-1" aria-label="Etapas do pedido">
        {PASSOS.map((rotulo, i) => (
          <li key={rotulo} aria-current={i === passo ? "step" : undefined} className="text-center">
            <span className={`mx-auto mb-1 block h-1.5 rounded-full ${i <= passo ? "bg-forest-700" : "bg-slate-200"}`} />
            <span className={`text-xs ${i === passo ? "font-semibold text-forest-800" : "text-slate-600"}`}>{rotulo}</span>
          </li>
        ))}
      </ol>

      {atual === null && (
        <button type="button" disabled={salvando} onClick={() => salvar("em_producao", "Produção iniciada.")} className={`${botaoPrimario} w-full`}>
          {salvando ? "Salvando..." : "Iniciar produção"}
        </button>
      )}

      {atual === "em_producao" && (
        <button type="button" disabled={salvando} onClick={() => salvar("pronto", "Marcado como pronto.")} className={`${botaoPrimario} w-full`}>
          {salvando ? "Salvando..." : "Marcar como pronto"}
        </button>
      )}

      {atual === "pronto" && (
        <div className="space-y-3">
          <div>{campoRastreio}</div>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={salvando} onClick={() => salvar("enviado", "Marcado como enviado.")} className={`${botaoPrimario} flex-1`}>
              {salvando ? "Salvando..." : "Marcar como enviado"}
            </button>
            <button type="button" disabled={salvando} onClick={() => salvar("retirado", "Marcado como retirado.")} className={botaoSecundario}>
              Cliente retirou
            </button>
          </div>
        </div>
      )}

      {atual === "enviado" && (
        <div className="space-y-3">
          <p className="text-slate-700">
            Enviado{pedido.statusOperacionalEm ? ` em ${formatarDataHora(pedido.statusOperacionalEm)}` : ""}
            {pedido.codigoRastreio ? (
              <>
                {" · rastreio "}
                <strong className="tabular-nums text-ink">{pedido.codigoRastreio}</strong>
              </>
            ) : (
              " · sem código de rastreio"
            )}
          </p>
          {avisoEnvio && (
            <a href={avisoEnvio} target="_blank" rel="noopener noreferrer" className={`${botaoPrimario} w-full`}>
              Avisar o cliente no WhatsApp
            </a>
          )}
          <div>{campoRastreio}</div>
          {rastreio.trim().toUpperCase() !== (pedido.codigoRastreio ?? "") && (
            <button type="button" disabled={salvando} onClick={() => salvar("enviado", "Rastreio salvo.")} className={botaoSecundario}>
              {salvando ? "Salvando..." : "Salvar rastreio"}
            </button>
          )}
        </div>
      )}

      {atual === "retirado" && (
        <p className="text-slate-700">
          Retirado pelo cliente{pedido.statusOperacionalEm ? ` em ${formatarDataHora(pedido.statusOperacionalEm)}` : ""}.
        </p>
      )}

      <p role="status" className={`mt-2 text-sm ${aviso?.tipo === "erro" ? "text-red-700" : "text-forest-700"}`}>
        {aviso?.texto}
      </p>

      {anterior !== undefined && (
        <button
          type="button"
          disabled={salvando}
          onClick={() =>
            salvar(anterior, `Voltou para ${anterior ? ROTULO_OPERACIONAL[anterior] : "A produzir"}.`)
          }
          className="mt-1 inline-flex min-h-11 items-center text-sm text-slate-600 underline underline-offset-2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 disabled:opacity-50"
        >
          Desfazer: voltar para {anterior ? ROTULO_OPERACIONAL[anterior] : "A produzir"}
        </button>
      )}
    </SecaoPainel>
  );
}
