import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatCents } from "@/lib/format";
import { rotuloCategoria } from "@/lib/constants";
import { promocaoDoProduto } from "@/lib/promocao";
import { Selo } from "@/components/ChipsFiltro";

export const dynamic = "force-dynamic";

export default async function AdminProdutosPage() {
  const [produtos, vendidos] = await Promise.all([
    prisma.produto.findMany({ orderBy: { id: "asc" } }),
    prisma.itemPedido.groupBy({
      by: ["produtoId"],
      where: { pedido: { statusPedido: "pago" } },
      _count: { _all: true },
      _sum: { precoUnitarioCents: true },
    }),
  ]);
  const vendasPorProduto = new Map(
    vendidos.map((v) => [v.produtoId, { unidades: v._count._all, receitaCents: v._sum.precoUnitarioCents ?? 0 }])
  );

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="min-w-0 break-words font-heading text-2xl font-bold uppercase tracking-wide text-forest-800">
          Produtos
        </h1>
        <Link
          href="/admin/produtos/novo"
          className="inline-flex min-h-11 items-center rounded-md bg-forest-700 px-4 font-heading text-sm font-bold uppercase tracking-wide text-white transition hover:bg-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 focus-visible:ring-offset-2"
        >
          Novo produto
        </Link>
      </div>

      {produtos.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="font-medium text-ink">Nenhum produto cadastrado.</p>
          <Link href="/admin/produtos/novo" className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-forest-700 hover:underline">
            Cadastrar o primeiro produto
          </Link>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          {produtos.map((produto) => {
            const venda = vendasPorProduto.get(produto.id);
            const promocao = promocaoDoProduto(produto);
            return (
              <li key={produto.id} className="relative flex items-center gap-4 p-4 transition-colors hover:bg-slate-50">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={produto.imagemUrl}
                  alt=""
                  width={64}
                  height={64}
                  loading="lazy"
                  className="h-16 w-16 shrink-0 rounded-lg border border-slate-200 bg-slate-50 object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/admin/produtos/${produto.id}`}
                      className="font-medium text-ink after:absolute after:inset-0 hover:text-forest-700 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-forest-500"
                    >
                      {produto.nome}
                    </Link>
                    <Selo tom={produto.ativo ? "sucesso" : "neutro"}>{produto.ativo ? "Ativo" : "Inativo"}</Selo>
                  </div>
                  <p className="mt-0.5 text-sm text-slate-600">
                    {rotuloCategoria(produto.categoria)} · {formatCents(produto.precoCents)}
                    {promocao && (
                      <>
                        {" "}(de <s>{formatCents(promocao.originalCents)}</s>, -{promocao.percentual}%
                        {promocao.selo && ` ${promocao.selo}`})
                      </>
                    )}
                    {produto.cores.length > 0 && ` · ${produto.cores.join(", ")}`}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-slate-500">
                    Tamanhos: {produto.tamanhos.join(", ") || "-"}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-display text-2xl tabular-nums text-forest-700">{venda?.unidades ?? 0}</p>
                  <p className="text-xs text-slate-600">
                    {venda?.unidades === 1 ? "vendido" : "vendidos"}
                    {venda ? ` · ${formatCents(venda.receitaCents)}` : ""}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-3 text-xs text-slate-600">Total vendido conta só itens de pedidos pagos.</p>
    </div>
  );
}
