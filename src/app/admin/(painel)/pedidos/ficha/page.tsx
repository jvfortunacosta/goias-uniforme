import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { BotaoImprimir } from "@/components/BotaoImprimir";
import {
  agruparPedidos,
  descricaoItem,
  nomeExibicao,
  numeroPedido,
  rotuloEtapa,
  SEM_PAGAMENTO_BRUTO,
} from "@/lib/pedidosAgrupados";
import { ordemTamanho, resumirPorProduto } from "@/lib/producao";
import { exigirPagina } from "@/lib/sessao";

export const dynamic = "force-dynamic";

const botaoSecundario =
  "inline-flex min-h-11 items-center rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-ink hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500";

const dataCurta = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" });
const dataHora = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

// Ficha dos pedidos selecionados na lista, pra imprimir e levar pra confecção.
export default async function FichaProducaoPage({
  searchParams,
}: {
  searchParams: Promise<{ n?: string }>;
}) {
  await exigirPagina("pedidos");
  const { n } = await searchParams;
  const numeros = new Set(
    (n ?? "")
      .split(",")
      .map((x) => Number(x.trim()))
      .filter((x) => Number.isInteger(x) && x > 0)
  );

  const pedidos = await prisma.pedido.findMany({
    where: { arquivadoEm: null },
    include: { itens: true },
    omit: SEM_PAGAMENTO_BRUTO,
  });
  const compras = agruparPedidos(pedidos)
    .filter((c) => c.status === "pago" && numeros.has(c.principal.numero))
    .sort((a, b) => a.principal.numero - b.principal.numero);

  const itens = compras.flatMap((c) => c.principal.itens);
  const porProduto = resumirPorProduto(itens);

  return (
    <div className="text-ink print:text-[12px]">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-heading text-2xl font-bold uppercase tracking-wide text-forest-800">Ficha de produção</h1>
        <div className="flex gap-2 print:hidden">
          <Link href="/admin/pedidos" className={botaoSecundario}>
            Voltar para pedidos
          </Link>
          {compras.length > 0 && <BotaoImprimir className={botaoSecundario} />}
        </div>
      </div>
      <p className="mb-6 text-sm text-slate-600">
        {compras.length} {compras.length === 1 ? "pedido" : "pedidos"} · {itens.length}{" "}
        {itens.length === 1 ? "peça" : "peças"} · gerada em {dataHora.format(new Date())}
      </p>

      {compras.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center text-slate-600">
          Nenhum pedido pago selecionado. Volte para a lista, marque os pedidos e clique em &ldquo;Imprimir ficha de
          produção&rdquo;.
        </p>
      ) : (
        <>
          <h2 className="mb-2 font-heading text-sm font-bold uppercase tracking-wide text-forest-700">
            Total por produto
          </h2>
          <div className="mb-8 overflow-hidden rounded-lg border border-slate-300 bg-white">
            <table className="w-full text-sm print:text-[12px]">
              <thead>
                <tr className="border-b border-slate-300 bg-slate-50 text-left text-xs font-medium text-slate-600">
                  <th scope="col" className="px-3 py-2">Produto</th>
                  <th scope="col" className="px-3 py-2">Cor</th>
                  <th scope="col" className="px-3 py-2">Tamanho</th>
                  <th scope="col" className="px-3 py-2 text-right">Qtd.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {porProduto.flatMap((produto) =>
                  produto.linhas.map((linha, i) => (
                    <tr key={`${produto.nomeProduto}-${linha.cor}-${linha.tamanho}`}>
                      <td className="px-3 py-1.5 font-medium">{i === 0 ? produto.nomeProduto : ""}</td>
                      <td className="px-3 py-1.5">{linha.cor === "-" ? "Sem cor" : linha.cor}</td>
                      <td className="px-3 py-1.5">{linha.tamanho}</td>
                      <td className="px-3 py-1.5 text-right font-semibold tabular-nums">{linha.quantidade}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <h2 className="mb-2 font-heading text-sm font-bold uppercase tracking-wide text-forest-700">Pedidos</h2>
          <div className="space-y-4">
            {compras.map((compra) => {
              const p = compra.principal;
              const itensOrdenados = [...p.itens].sort(
                (a, b) =>
                  a.nomeProduto.localeCompare(b.nomeProduto) || ordemTamanho(a.tamanho) - ordemTamanho(b.tamanho)
              );
              return (
                <section key={p.id} className="break-inside-avoid rounded-lg border border-slate-300 bg-white p-4 print:p-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <p>
                      <span className="font-display text-2xl tabular-nums text-forest-800">{numeroPedido(p.numero)}</span>{" "}
                      <span className="font-semibold">{nomeExibicao(p.clienteNome)}</span>
                    </p>
                    <p className="text-sm text-slate-600">
                      {p.freteServico ?? "Envio não informado"} · {p.enderecoCidade}/{p.enderecoEstado}
                      {p.dataPagamento ? ` · pago em ${dataCurta.format(new Date(p.dataPagamento))}` : ""} ·{" "}
                      {rotuloEtapa(compra)}
                    </p>
                  </div>

                  {compra.divergentes.length > 0 && (
                    <p className="mt-2 rounded border border-amber-400 bg-amber-50 px-2 py-1 text-sm text-amber-900">
                      <strong>Conferir com o cliente antes de produzir.</strong> Tentativa anterior com itens
                      diferentes: {compra.divergentes.map((t) => t.itens.map(descricaoItem).join("; ")).join(" | ")}
                    </p>
                  )}

                  <table className="mt-3 w-full text-sm print:text-[12px]">
                    <thead>
                      <tr className="border-b border-slate-300 text-left text-xs font-medium text-slate-600">
                        <th scope="col" className="w-8 py-1.5">
                          <span className="sr-only">Feito</span>
                        </th>
                        <th scope="col" className="py-1.5 pr-3">Produto</th>
                        <th scope="col" className="py-1.5 pr-3">Tamanho</th>
                        <th scope="col" className="py-1.5 pr-3">Cor</th>
                        <th scope="col" className="py-1.5 pr-3">Nome</th>
                        <th scope="col" className="py-1.5">Número</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {itensOrdenados.map((item) => {
                        const nome = item.nomePersonalizado?.trim().toUpperCase();
                        const numero = item.numeroPersonalizado?.trim();
                        return (
                          <tr key={item.id}>
                            <td className="py-2">
                              <span aria-hidden="true" className="block h-4 w-4 rounded-sm border-2 border-slate-500" />
                            </td>
                            <td className="py-2 pr-3">{item.nomeProduto}</td>
                            <td className="py-2 pr-3 font-semibold">{item.tamanho ?? "-"}</td>
                            <td className="py-2 pr-3 font-semibold">
                              {item.cor ?? <span className="text-amber-800">Sem cor</span>}
                            </td>
                            <td className="py-2 pr-3 font-display text-lg tracking-wide">
                              {nome || (numero ? <span className="font-sans text-sm text-amber-800">Falta o nome</span> : "-")}
                            </td>
                            <td className="py-2 font-display text-lg tabular-nums">
                              {numero || (nome ? <span className="font-sans text-sm text-amber-800">Falta o número</span> : "-")}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </section>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
