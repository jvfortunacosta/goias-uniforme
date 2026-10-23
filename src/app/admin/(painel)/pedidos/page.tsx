import { prisma } from "@/lib/prisma";
import { agruparPedidos } from "@/lib/pedidosAgrupados";
import { PedidosAdminLista } from "@/components/PedidosAdminLista";

export const dynamic = "force-dynamic";

export default async function AdminPedidosPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; pedido?: string }>;
}) {
  const { status, q, pedido } = await searchParams;

  const pedidos = await prisma.pedido.findMany({
    orderBy: { dataCriacao: "desc" },
    include: { itens: true },
  });

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="min-w-0 break-words font-heading text-2xl font-bold uppercase tracking-wide text-forest-800">
          Pedidos
        </h1>
        <a
          href="/api/admin/pedidos/export"
          className="inline-flex min-h-11 items-center rounded-md border border-slate-300 px-4 text-sm hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
        >
          Exportar CSV
        </a>
      </div>

      <PedidosAdminLista
        compras={agruparPedidos(pedidos)}
        statusInicial={status ?? "todos"}
        buscaInicial={q ?? ""}
        pedidoInicial={pedido ?? ""}
      />
    </div>
  );
}
