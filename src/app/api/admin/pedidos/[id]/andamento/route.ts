import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { registrarAcao } from "@/lib/adminLog";
import { numeroPedido, ROTULO_OPERACIONAL, STATUS_OPERACIONAL } from "@/lib/pedidosAgrupados";
import { barrarApi } from "@/lib/sessao";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  statusOperacional: z.enum(STATUS_OPERACIONAL).nullable(),
  codigoRastreio: z.string().trim().max(60).nullable().optional(),
});

// Andamento da produção/entrega. Só vale pra pedido pago e não arquivado.
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const negado = await barrarApi("pedidos");
  if (negado) return negado;

  const { id } = await params;
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  }

  const pedido = await prisma.pedido.findUnique({
    where: { id },
    select: { statusPedido: true, arquivadoEm: true, numero: true },
  });
  if (!pedido) {
    return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
  }
  if (pedido.statusPedido !== "pago") {
    return NextResponse.json(
      { error: "O andamento só pode ser marcado em pedido pago." },
      { status: 409 }
    );
  }
  if (pedido.arquivadoEm) {
    return NextResponse.json(
      { error: "Pedido arquivado. Desarquive antes de mudar o andamento." },
      { status: 409 }
    );
  }

  const { statusOperacional, codigoRastreio } = parsed.data;
  const atualizado = await prisma.pedido.update({
    where: { id },
    data: {
      statusOperacional,
      statusOperacionalEm: statusOperacional ? new Date() : null,
      codigoRastreio:
        statusOperacional === "enviado" ? codigoRastreio?.toUpperCase() || null : null,
    },
    select: { statusOperacional: true, codigoRastreio: true, statusOperacionalEm: true },
  });
  await registrarAcao(
    "pedido.andamento",
    `Marcou o pedido ${numeroPedido(pedido.numero)} como ${statusOperacional ? ROTULO_OPERACIONAL[statusOperacional] : "a produzir"}${
      atualizado.codigoRastreio ? ` (rastreio ${atualizado.codigoRastreio})` : ""
    }`
  );

  return NextResponse.json(atualizado);
}
