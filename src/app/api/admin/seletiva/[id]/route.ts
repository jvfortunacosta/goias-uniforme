import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const inscricao = await prisma.inscricaoSeletiva.findUnique({ where: { id } });
  if (!inscricao) {
    return NextResponse.json({ error: "Inscrição não encontrada." }, { status: 404 });
  }
  if (inscricao.statusPagamento === "pago") {
    return NextResponse.json(
      { error: "Não é possível excluir uma inscrição já paga." },
      { status: 409 }
    );
  }
  await prisma.inscricaoSeletiva.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
