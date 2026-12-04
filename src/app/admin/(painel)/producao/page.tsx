import Link from "next/link";
import { BotaoImprimir } from "@/components/BotaoImprimir";
import { carregarItensProducao, numeroPedido, ordemTamanho, resumirPorProduto } from "@/lib/producao";

export const dynamic = "force-dynamic";

const botaoSecundario =
  "inline-flex min-h-11 items-center rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-ink hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500";

function LinkPedido({ id, numero, bloco = false }: { id: string; numero: number; bloco?: boolean }) {
  return (
    <Link
      href={`/admin/pedidos?pedido=${id}`}
      className={`font-medium tabular-nums text-forest-700 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 ${
        bloco ? "inline-flex min-h-11 items-center" : ""
      }`}
    >
      {numeroPedido(numero)}
    </Link>
  );
}

export default async function ProducaoPage() {
  const itens = await carregarItensProducao();
  const porProduto = resumirPorProduto(itens);
  const totalGeral = itens.length;
  const pedidosPagos = new Set(itens.map((i) => i.pedidoId)).size;
  const comAlerta = itens.filter((i) => i.alertas.length > 0);

  const personalizados = itens
    .filter((i) => i.nomePersonalizado || i.numeroPersonalizado)
    .sort((a, b) =>
      a.nomeProduto === b.nomeProduto
        ? (a.cor ?? "").localeCompare(b.cor ?? "") || ordemTamanho(a.tamanho) - ordemTamanho(b.tamanho)
        : a.nomeProduto.localeCompare(b.nomeProduto)
    );

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-4">
        <h1 className="min-w-0 break-words font-heading text-2xl font-bold uppercase tracking-wide text-forest-800">
          Resumo de produção
        </h1>
        <div className="flex gap-2 print:hidden">
          <BotaoImprimir className={botaoSecundario} />
          <a href="/api/admin/producao/export" className={botaoSecundario}>
            Exportar CSV
          </a>
        </div>
      </div>
      <p className="mb-6 text-sm text-slate-600">Baseado apenas em pedidos com pagamento confirmado. Pedidos arquivados ficam de fora.</p>

      <dl className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { rotulo: "Peças no total", valor: totalGeral },
          { rotulo: "Pedidos pagos", valor: pedidosPagos },
          { rotulo: "Peças personalizadas", valor: personalizados.length },
          { rotulo: "Peças com alerta", valor: comAlerta.length },
        ].map((ind) => (
          <div key={ind.rotulo} className="rounded-lg border border-slate-200 bg-white p-4">
            <dt className="text-xs font-medium text-slate-600">{ind.rotulo}</dt>
            <dd className="mt-1 font-display text-3xl tabular-nums text-forest-700">{ind.valor}</dd>
          </div>
        ))}
      </dl>

      {comAlerta.length > 0 && (
        <section
          aria-labelledby="producao-alertas"
          className="mb-8 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900"
        >
          <h2 id="producao-alertas" className="flex items-center gap-2 font-semibold">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
              <path d="M12 9v4M12 17h.01" />
            </svg>
            Confira antes de mandar pra produção
          </h2>
          <ul className="mt-2 space-y-1 text-sm">
            {comAlerta.map((i) => (
              <li key={i.id}>
                <LinkPedido id={i.pedidoId} numero={i.pedido.numero} /> · {i.nomeProduto} {i.tamanho ?? ""} ({i.pedido.clienteNome}):{" "}
                <strong>{i.alertas.join(", ")}</strong>
              </li>
            ))}
          </ul>
        </section>
      )}

      <h2 className="mb-3 font-heading text-lg font-bold uppercase tracking-wide text-forest-700">
        Quantidade por produto
      </h2>
      {porProduto.length === 0 ? (
        <p className="mb-8 rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center text-slate-600">
          Nenhum pedido pago ainda.
        </p>
      ) : (
        <div className="mb-8 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-medium text-slate-500">
                <th scope="col" className="px-4 py-3">Cor</th>
                <th scope="col" className="px-4 py-3">Tamanho</th>
                <th scope="col" className="px-4 py-3 text-right">Quantidade</th>
              </tr>
            </thead>
            {porProduto.map((produto) => (
              <tbody key={produto.nomeProduto} className="break-inside-avoid border-b border-slate-200 last:border-0">
                <tr className="bg-forest-50/60">
                  <th scope="rowgroup" colSpan={2} className="px-4 py-2.5 text-left font-semibold text-forest-800">
                    {produto.nomeProduto}
                  </th>
                  <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-forest-800">
                    {produto.total} {produto.total === 1 ? "peça" : "peças"}
                  </td>
                </tr>
                {produto.linhas.map((linha) => (
                  <tr key={`${linha.cor}-${linha.tamanho}`} className="border-t border-slate-100">
                    <td className="px-4 py-2 text-slate-700">
                      {linha.cor === "-" ? <span className="text-amber-800">Sem cor</span> : linha.cor}
                    </td>
                    <td className="px-4 py-2 text-slate-700">{linha.tamanho}</td>
                    <td className="px-4 py-2 text-right font-medium tabular-nums">{linha.quantidade}</td>
                  </tr>
                ))}
              </tbody>
            ))}
            <tfoot>
              <tr className="border-t-2 border-slate-300 bg-slate-50">
                <th scope="row" colSpan={2} className="px-4 py-3 text-left font-semibold text-ink">
                  Total geral
                </th>
                <td className="px-4 py-3 text-right font-bold tabular-nums text-ink">{totalGeral} peças</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      <h2 className="mb-3 font-heading text-lg font-bold uppercase tracking-wide text-forest-700">
        Peças personalizadas
      </h2>
      {personalizados.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center text-slate-600">
          Nenhuma peça personalizada ainda.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-medium text-slate-500">
                <th scope="col" className="px-4 py-3">Produto</th>
                <th scope="col" className="px-4 py-3">Cor</th>
                <th scope="col" className="px-4 py-3">Tamanho</th>
                <th scope="col" className="px-4 py-3">Nome</th>
                <th scope="col" className="px-4 py-3">Número</th>
                <th scope="col" className="px-4 py-3">Pedido</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {personalizados.map((item) => (
                <tr key={item.id} className={item.alertas.length ? "bg-amber-50/60" : undefined}>
                  <td className="px-4 py-2.5">{item.nomeProduto}</td>
                  <td className="px-4 py-2.5">{item.cor ?? <span className="text-amber-800">Sem cor</span>}</td>
                  <td className="px-4 py-2.5">{item.tamanho ?? "-"}</td>
                  <td className="px-4 py-2.5 font-medium">
                    {item.nomePersonalizado?.toUpperCase() || <span className="text-amber-800">Falta o nome</span>}
                  </td>
                  <td className="px-4 py-2.5 tabular-nums">
                    {item.numeroPersonalizado || <span className="text-amber-800">Falta o número</span>}
                  </td>
                  <td className="px-4 py-0.5">
                    <LinkPedido id={item.pedidoId} numero={item.pedido.numero} bloco />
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
