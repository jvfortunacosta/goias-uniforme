import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// Preços atuais dos produtos, pro carrinho (guardado no navegador) não mostrar
// valor antigo depois que o preço muda (ex.: início ou fim de uma promoção).
// O checkout continua recalculando tudo no servidor.
export async function GET() {
  const produtos = await prisma.produto.findMany({
    where: { ativo: true },
    select: { id: true, precoCents: true },
  });
  return NextResponse.json(produtos);
}
