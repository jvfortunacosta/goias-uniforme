import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { registrarAcao } from "@/lib/adminLog";
import { numeroPedido } from "@/lib/pedidosAgrupados";
import { barrarApi } from "@/lib/sessao";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  // Todas as tentativas de uma compra vão juntas.
  ids: z.array(z.string().min(1).max(40)).min(1).max(50),
  arquivar: z.boolean(),
});

// Arquiva pedido de teste ou descartado (sai das listas, contagens e produção)
// ou devolve pra lista. Não apaga nada.
export async function POST(req: NextRequest) {
  const negado = await barrarApi("pedidos");
  if (negado) return negado;

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  }
  const { ids, arquivar } = parsed.data;

  const pedidos = await prisma.pedido.findMany({
    where: { id: { in: ids } },
    select: { id: true, numero: true },
  });
  if (pedidos.length === 0) {
    return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
  }

  await prisma.pedido.updateMany({
    where: { id: { in: pedidos.map((p) => p.id) } },
    data: { arquivadoEm: arquivar ? new Date() : null },
  });
  await registrarAcao(
    arquivar ? "pedido.arquivar" : "pedido.desarquivar",
    `${arquivar ? "Arquivou" : "Desarquivou"} ${pedidos
      .map((p) => numeroPedido(p.numero))
      .sort()
      .join(", ")}`
  );

  return NextResponse.json({ ok: true, total: pedidos.length });
}
