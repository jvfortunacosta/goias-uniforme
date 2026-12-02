import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { limitarPorIp } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

// Usado pelo carrinho pra saber se o pedido que o cliente abriu já foi pago e
// os itens podem sair do carrinho. Responde só sim ou não, nada do pedido.
export async function GET(req: NextRequest) {
  if (!limitarPorIp(req, "status-pedido", 30, 60 * 1000)) {
    return NextResponse.json({ error: "Muitas consultas." }, { status: 429 });
  }

  const id = req.nextUrl.searchParams.get("id") ?? "";
  if (!/^[a-z0-9]{20,40}$/i.test(id)) {
    return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
  }

  const pedido = await prisma.pedido.findUnique({ where: { id }, select: { statusPedido: true } });
  if (!pedido) {
    return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
  }

  return NextResponse.json({ pago: pedido.statusPedido === "pago" });
}
