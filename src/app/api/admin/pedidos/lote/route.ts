import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { registrarAcao } from "@/lib/adminLog";
import { numeroPedido, ROTULO_OPERACIONAL } from "@/lib/pedidosAgrupados";
import { barrarApi } from "@/lib/sessao";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  ids: z.array(z.string().min(1).max(40)).min(1).max(300),
  statusOperacional: z.enum(["em_producao", "pronto"]),
});

// Etapas que vêm antes de cada destino. Pedido que já está adiante (pronto,
// enviado) não volta pra trás numa ação em lote.
const ANTERIORES: Record<"em_producao" | "pronto", (string | null)[]> = {
  em_producao: [null],
  pronto: [null, "em_producao"],
};

// Move vários pedidos pagos de uma vez pra "Em produção" ou "Pronto".
export async function PUT(req: NextRequest) {
  const negado = await barrarApi("pedidos");
  if (negado) return negado;

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  }
  const { ids, statusOperacional } = parsed.data;

  const anteriores = ANTERIORES[statusOperacional];
  const where = {
    id: { in: ids },
    statusPedido: "pago",
    arquivadoEm: null,
    OR: [
      ...(anteriores.includes(null) ? [{ statusOperacional: null }] : []),
      { statusOperacional: { in: anteriores.filter((s): s is string => s !== null) } },
    ],
  };

  const alvo = await prisma.pedido.findMany({ where, select: { id: true, numero: true } });
  if (alvo.length > 0) {
    await prisma.pedido.updateMany({
      where: { ...where, id: { in: alvo.map((p) => p.id) } },
      data: { statusOperacional, statusOperacionalEm: new Date(), codigoRastreio: null },
    });
    await registrarAcao(
      "pedido.andamento",
      `Marcou ${alvo.length} ${alvo.length === 1 ? "pedido" : "pedidos"} como ${ROTULO_OPERACIONAL[statusOperacional]}: ${alvo
        .map((p) => numeroPedido(p.numero))
        .join(", ")}`
    );
  }

  return NextResponse.json({ atualizados: alvo.length, ignorados: ids.length - alvo.length });
}
