"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { formatCents } from "@/lib/format";
import { formatarCpf, formatarTelefone, linkWhatsApp } from "@/lib/contato";
import {
  codigoPedido,
  descricaoCurtaItem,
  ROTULO_OPERACIONAL,
  type PedidoSerializado,
  type StatusOperacional,
  resumoItens,
  statusCompra,
  type CompraAgrupada,
  type StatusCompra,
} from "@/lib/pedidosAgrupados";
import { ChipsFiltro, Selo } from "@/components/ChipsFiltro";
import { ItemPainel, PainelLateral, SecaoPainel } from "@/components/PainelLateral";

type Filtro = "todos" | StatusCompra;

const ROTULO_STATUS: Record<StatusCompra, string> = {
  pago: "Pago",
  pendente: "Pendente",
  recusado: "Recusado",
};

const TOM_STATUS = { pago: "sucesso", pendente: "alerta", recusado: "erro" } as const;

const dataHoraCurta = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});
const formatarDataHora = (iso: string) => dataHoraCurta.format(new Date(iso));

function normalizar(texto: string) {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

function combinaComBusca(compra: CompraAgrupada, termo: string) {
  if (!termo) return true;
  const t = normalizar(termo);
  const digitos = termo.replace(/\D/g, "");
  return compra.tentativas.some(
    (p) =>
      normalizar(p.clienteNome).includes(t) ||
      p.clienteEmail.toLowerCase().includes(t) ||
      codigoPedido(p.id).toLowerCase().includes(t.replace(/^#/, "")) ||
      (digitos.length >= 3 &&
        (p.clienteTelefone.replace(/\D/g, "").includes(digitos) ||
          p.clienteCpf.replace(/\D/g, "").includes(digitos)))
  );
}

function SeloStatus({ status }: { status: StatusCompra }) {
  return <Selo tom={TOM_STATUS[status]}>{ROTULO_STATUS[status]}</Selo>;
}

function metodo(p: { metodoPagamento: string; parcelas: number }) {
  const nome =
    p.metodoPagamento === "pix" ? "Pix" : p.metodoPagamento === "credit_card" ? "Cartão" : "Mercado Pago";
  return p.parcelas > 1 ? `${nome} (${p.parcelas}x)` : nome;
}

export function PedidosAdminLista({
  compras,
  statusInicial,
  buscaInicial,
  pedidoInicial,
}: {
  compras: CompraAgrupada[];
  statusInicial: string;
  buscaInicial: string;
  pedidoInicial: string;
}) {
  const [status, setStatus] = useState<Filtro>(
    ["todos", "pago", "pendente", "recusado"].includes(statusInicial) ? (statusInicial as Filtro) : "todos"
  );
  const [texto, setTexto] = useState(buscaInicial);
  const [busca, setBusca] = useState(buscaInicial);
  const [aberta, setAberta] = useState<CompraAgrupada | null>(
    () => compras.find((c) => c.tentativas.some((p) => p.id === pedidoInicial)) ?? null
  );

  useEffect(() => {
    const t = setTimeout(() => setBusca(texto.trim()), 250);
    return () => clearTimeout(t);
  }, [texto]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (status !== "todos") params.set("status", status);
    if (busca) params.set("q", busca);
    if (aberta) params.set("pedido", aberta.principal.id);
    const qs = params.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }, [status, busca, aberta]);

  // Mantém o painel com os dados mais novos depois de um router.refresh().
  useEffect(() => {
    setAberta((atual) =>
      atual ? (compras.find((c) => c.principal.id === atual.principal.id) ?? null) : null
    );
  }, [compras]);

  const contagem = useMemo(
    () => ({
      todos: compras.length,
      pendente: compras.filter((c) => c.status === "pendente").length,
      pago: compras.filter((c) => c.status === "pago").length,
      recusado: compras.filter((c) => c.status === "recusado").length,
    }),
    [compras]
  );

  const visiveis = useMemo(
    () =>
      compras
        .filter((c) => status === "todos" || c.status === status)
        .filter((c) => combinaComBusca(c, busca))
        .sort((a, b) => b.principal.dataCriacao.localeCompare(a.principal.dataCriacao)),
    [compras, status, busca]
  );

  return (
    <div>
      <ChipsFiltro
        rotulo="Filtrar por status"
        valor={status}
        aoMudar={setStatus}
        opcoes={[
          { valor: "todos", label: "Todos", total: contagem.todos },
          { valor: "pendente", label: "Pendente", total: contagem.pendente },
          { valor: "pago", label: "Pago", total: contagem.pago },
          { valor: "recusado", label: "Recusado", total: contagem.recusado },
        ]}
      />

      <div className="mb-4">
        <label htmlFor="busca-pedidos" className="mb-1 block text-sm font-medium text-ink">
          Buscar pedido
        </label>
        <input
          id="busca-pedidos"
          type="search"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Cliente, e-mail, telefone, CPF ou código"
          className="min-h-11 w-full rounded-lg border border-slate-400 bg-white px-3 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20"
        />
      </div>

      <p className="sr-only" role="status" aria-atomic="true">
        {visiveis.length} {visiveis.length === 1 ? "pedido encontrado" : "pedidos encontrados"}
      </p>

      {visiveis.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="font-medium text-ink">
            {busca ? <>Nenhum pedido encontrado para &ldquo;{busca}&rdquo;.</> : "Nenhum pedido com esse status."}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {busca
              ? "Confira a grafia, tente só o primeiro nome ou os 8 caracteres do código."
              : "Os outros status continuam disponíveis."}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {busca && (
              <button
                type="button"
                onClick={() => {
                  setTexto("");
                  setBusca("");
                }}
                className="min-h-11 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-forest-700 hover:bg-slate-50"
              >
                Limpar busca
              </button>
            )}
            {status !== "todos" && (
              <button
                type="button"
                onClick={() => setStatus("todos")}
                className="min-h-11 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-forest-700 hover:bg-slate-50"
              >
                Ver todos os status
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="hidden rounded-xl border border-slate-200 bg-white shadow-sm md:block">
            <table className="w-full table-fixed text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-medium text-slate-500">
                  <th scope="col" className="w-36 px-4 py-3">Data</th>
                  <th scope="col" className="w-[24%] px-4 py-3">Cliente</th>
                  <th scope="col" className="px-4 py-3">Itens</th>
                  <th scope="col" className="w-28 px-4 py-3 text-right">Total</th>
                  <th scope="col" className="w-32 px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visiveis.map((compra) => {
                  const p = compra.principal;
                  return (
                    <tr
                      key={p.id}
                      onClick={() => setAberta(compra)}
                      className="cursor-pointer align-top transition-colors hover:bg-slate-50"
                    >
                      <td className="px-4 py-3 tabular-nums text-slate-600">
                        {formatarDataHora(p.dataCriacao)}
                        <span className="block text-xs text-slate-500">#{codigoPedido(p.id)}</span>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setAberta(compra);
                          }}
                          className="line-clamp-2 max-w-full break-words rounded text-left font-medium text-ink hover:text-forest-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
                        >
                          {p.clienteNome}
                        </button>
                        <span className="block truncate text-xs text-slate-500">{p.clienteEmail}</span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <span className="line-clamp-2">{resumoItens(p.itens)}</span>
                        {compra.tentativas.length > 1 && (
                          <span className="mt-0.5 block text-xs text-slate-500">
                            +{compra.tentativas.length - 1}{" "}
                            {compra.tentativas.length === 2 ? "tentativa" : "tentativas"}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-medium tabular-nums text-ink">
                        {formatCents(p.valorTotalCents)}
                      </td>
                      <td className="px-4 py-3">
                        <SeloStatus status={compra.status} />
                        <RotuloAndamento compra={compra} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ul className="space-y-3 md:hidden">
            {visiveis.map((compra) => {
              const p = compra.principal;
              return (
                <li key={p.id} className="relative rounded-lg border border-slate-200 bg-white p-4">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setAberta(compra)}
                      className="min-w-0 truncate text-left font-medium text-ink after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-forest-500"
                    >
                      {p.clienteNome}
                    </button>
                    <div className="shrink-0 text-right">
                      <SeloStatus status={compra.status} />
                      <RotuloAndamento compra={compra} />
                    </div>
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm text-slate-600">{resumoItens(p.itens)}</p>
                  <p className="mt-1 flex justify-between text-sm tabular-nums text-slate-600">
                    <span>
                      {formatarDataHora(p.dataCriacao)} · #{codigoPedido(p.id)}
                    </span>
                    <span className="font-medium text-ink">{formatCents(p.valorTotalCents)}</span>
                  </p>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <PainelPedido compra={aberta} aoFechar={() => setAberta(null)} />
    </div>
  );
}

function PainelPedido({ compra, aoFechar }: { compra: CompraAgrupada | null; aoFechar: () => void }) {
  const p = compra?.principal;
  const whatsapp = p
    ? linkWhatsApp(p.clienteTelefone, p.clienteNome, `sobre o seu pedido #${codigoPedido(p.id)}`)
    : null;

  return (
    <PainelLateral
      aberto={compra !== null}
      aoFechar={aoFechar}
      titulo={p ? `Pedido #${codigoPedido(p.id)}` : ""}
      cabecalho={
        compra &&
        p && (
          <>
            <SeloStatus status={compra.status} />
            <span>{formatCents(p.valorTotalCents)}</span>
          </>
        )
      }
    >
      {compra && p && (
        <>
          {compra.status === "pago" && <AndamentoPedido pedido={p} />}

          <SecaoPainel titulo="Cliente">
            <ItemPainel rotulo="Nome">{p.clienteNome}</ItemPainel>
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
                <a
                  href={whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-forest-700 hover:border-forest-400 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
                >
                  WhatsApp
                </a>
              </div>
            )}
          </SecaoPainel>

          <SecaoPainel titulo={`Itens (${p.itens.length})`} lista>
            <ul className="space-y-2">
              {p.itens.map((item) => (
                <li key={item.id} className="rounded-md bg-slate-50 px-3 py-2">
                  <div className="flex justify-between gap-3">
                    <span className="font-medium text-ink">{descricaoCurtaItem(item)}</span>
                    <span className="tabular-nums text-slate-600">{formatCents(item.precoUnitarioCents)}</span>
                  </div>
                  {(item.nomePersonalizado || item.numeroPersonalizado) && (
                    <p className="mt-0.5 text-slate-600">
                      Personalização: {item.nomePersonalizado ? `“${item.nomePersonalizado}”` : "sem nome"}
                      {" · "}
                      {item.numeroPersonalizado ? `nº ${item.numeroPersonalizado}` : "sem número"}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </SecaoPainel>

          <SecaoPainel titulo="Valores">
            <ItemPainel rotulo="Itens">{formatCents(p.itensCents)}</ItemPainel>
            <ItemPainel rotulo="Frete">
              {formatCents(p.freteCents)}
              {p.freteServico && <span className="block text-xs text-slate-500">{p.freteServico}{p.fretePrazoDias ? `, ${p.fretePrazoDias} dias úteis` : ""}</span>}
            </ItemPainel>
            <ItemPainel rotulo="Total">
              <strong>{formatCents(p.valorTotalCents)}</strong>
            </ItemPainel>
            <ItemPainel rotulo="Pagamento">{metodo(p)}</ItemPainel>
          </SecaoPainel>

          <SecaoPainel titulo="Entrega">
            <ItemPainel rotulo="Endereço">
              {p.enderecoLogradouro}, {p.enderecoNumero}
              {p.enderecoComplemento ? ` (${p.enderecoComplemento})` : ""}
              <span className="block">
                {p.enderecoBairro}, {p.enderecoCidade}/{p.enderecoEstado}
              </span>
              <span className="block tabular-nums">CEP {p.enderecoCep}</span>
            </ItemPainel>
          </SecaoPainel>

          <SecaoPainel
            titulo={compra.tentativas.length > 1 ? `Histórico de pagamento (${compra.tentativas.length} pedidos)` : "Histórico de pagamento"}
            lista
          >
            <ul className="space-y-2">
              {compra.tentativas.map((t) => (
                <li key={t.id} className="rounded-md bg-slate-50 px-3 py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="tabular-nums text-slate-700">
                      {formatarDataHora(t.dataCriacao)} · #{codigoPedido(t.id)}
                    </span>
                    <SeloStatus status={statusCompra(t.statusPedido)} />
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {metodo(t)}
                    {t.dataPagamento ? ` · pago em ${formatarDataHora(t.dataPagamento)}` : ""}
                    {t.mercadopagoPaymentId ? ` · MP ${t.mercadopagoPaymentId}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          </SecaoPainel>

          <a
            href={`/pedido/${p.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center text-sm font-medium text-forest-700 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
          >
            Ver página do pedido (como o cliente vê)
          </a>
        </>
      )}
    </PainelLateral>
  );
}

function RotuloAndamento({ compra }: { compra: CompraAgrupada }) {
  if (compra.status !== "pago") return null;
  const atual = compra.principal.statusOperacional as StatusOperacional | null;
  return (
    <span className="mt-1 block text-xs text-slate-600">
      {atual ? ROTULO_OPERACIONAL[atual] : "Aguardando produção"}
    </span>
  );
}

const ETAPAS: { valor: StatusOperacional | null; rotulo: string }[] = [
  { valor: null, rotulo: "Aguardando produção" },
  { valor: "em_producao", rotulo: "Em produção" },
  { valor: "pronto", rotulo: "Pronto" },
  { valor: "enviado", rotulo: "Enviado" },
  { valor: "retirado", rotulo: "Retirado" },
];

const PASSOS = ["Pago", "Em produção", "Pronto", "Enviado ou retirado"];

function passoAtual(status: StatusOperacional | null) {
  if (status === "enviado" || status === "retirado") return 3;
  if (status === "pronto") return 2;
  if (status === "em_producao") return 1;
  return 0;
}

function AndamentoPedido({ pedido }: { pedido: PedidoSerializado }) {
  const router = useRouter();
  const salvo = (pedido.statusOperacional as StatusOperacional | null) ?? null;
  const [status, setStatus] = useState<StatusOperacional | null>(salvo);
  const [rastreio, setRastreio] = useState(pedido.codigoRastreio ?? "");
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  useEffect(() => {
    setStatus(salvo);
    setRastreio(pedido.codigoRastreio ?? "");
  }, [pedido.id, salvo, pedido.codigoRastreio]);

  const alterado =
    status !== salvo || (status === "enviado" && rastreio.trim() !== (pedido.codigoRastreio ?? ""));

  async function salvar() {
    setSalvando(true);
    setAviso(null);
    try {
      const res = await fetch(`/api/admin/pedidos/${pedido.id}/andamento`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statusOperacional: status, codigoRastreio: rastreio.trim() || null }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAviso({ tipo: "erro", texto: data.error ?? "Não foi possível salvar. Tente novamente." });
        return;
      }
      setAviso({ tipo: "ok", texto: "Andamento salvo." });
      router.refresh();
    } catch {
      setAviso({ tipo: "erro", texto: "Falha de conexão. Tente novamente." });
    } finally {
      setSalvando(false);
    }
  }

  const passo = passoAtual(salvo);

  return (
    <SecaoPainel titulo="Andamento" lista>
      <ol className="mb-4 grid grid-cols-4 gap-1" aria-label="Etapas do pedido">
        {PASSOS.map((rotulo, i) => (
          <li key={rotulo} aria-current={i === passo ? "step" : undefined} className="text-center">
            <span
              className={`mx-auto mb-1 block h-1.5 rounded-full ${i <= passo ? "bg-forest-700" : "bg-slate-200"}`}
            />
            <span className={`text-xs ${i === passo ? "font-semibold text-forest-800" : "text-slate-600"}`}>
              {rotulo}
            </span>
          </li>
        ))}
      </ol>

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-ink">Etapa atual</legend>
        <div className="grid grid-cols-2 gap-2">
          {ETAPAS.map((etapa) => {
            const marcado = status === etapa.valor;
            return (
              <label
                key={etapa.rotulo}
                className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm transition-colors focus-within:ring-2 focus-within:ring-forest-500 ${
                  marcado ? "border-forest-700 bg-forest-50 font-medium text-forest-800" : "border-slate-300 text-ink hover:border-forest-400"
                } ${etapa.valor === null ? "col-span-2" : ""}`}
              >
                <input
                  type="radio"
                  name={`andamento-${pedido.id}`}
                  checked={marcado}
                  onChange={() => setStatus(etapa.valor)}
                  className="h-4 w-4 accent-forest-700"
                />
                {etapa.rotulo}
              </label>
            );
          })}
        </div>
      </fieldset>

      {status === "enviado" && (
        <div className="mt-3">
          <label htmlFor={`rastreio-${pedido.id}`} className="mb-1 block text-sm font-medium text-ink">
            Código de rastreio <span className="font-normal text-slate-600">(opcional)</span>
          </label>
          <input
            id={`rastreio-${pedido.id}`}
            value={rastreio}
            onChange={(e) => setRastreio(e.target.value)}
            placeholder="Ex.: AA123456789BR"
            className="min-h-11 w-full rounded-lg border border-slate-400 bg-white px-3 text-sm uppercase focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20"
          />
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={salvar}
          disabled={!alterado || salvando}
          aria-busy={salvando}
          className="min-h-11 rounded-md bg-forest-700 px-4 text-sm font-medium text-white hover:bg-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {salvando ? "Salvando..." : "Salvar andamento"}
        </button>
        <span role="status" className={`text-sm ${aviso?.tipo === "erro" ? "text-red-700" : "text-forest-700"}`}>
          {aviso?.texto}
        </span>
      </div>
      {pedido.statusOperacionalEm && (
        <p className="mt-2 text-xs text-slate-600">
          Atualizado em {formatarDataHora(pedido.statusOperacionalEm)}
          {pedido.codigoRastreio ? ` · rastreio ${pedido.codigoRastreio}` : ""}
        </p>
      )}
    </SecaoPainel>
  );
}
